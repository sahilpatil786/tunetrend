import os
import tempfile
import logging
import pickle
import secrets

import numpy as np
import pandas as pd
from dotenv import load_dotenv
from flask import Flask, request, jsonify, render_template, session, redirect, url_for
from flask_cors import CORS
from scipy import stats
from scipy.stats import spearmanr, percentileofscore
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import mean_squared_error
from sklearn.preprocessing import QuantileTransformer
from xgboost import XGBRegressor


load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


app = Flask(__name__)
CORS(app)
app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
app.config["MAX_CONTENT_LENGTH"] = 100 * 1024 * 1024  # 100MB


MODELS_DIR     = os.path.join(os.path.dirname(__file__), "models")
LEGACY_MODELS_DIR = os.path.dirname(__file__)
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD")


METADATA_COLS = {
    "track_id", "artist_id", "album_id", "listens_per_day", "listened_total",
    "log_listened_total", "days_since_upload", "label", "releasedate",
    "release_date", "is_latest_cohort", "cohort", "name", "duration",
    "audiodownload", "audio_url", "vocalinstrumental", "lang", "gender",
    "acousticelectric", "speed", "genres", "instruments", "vartags",
}


os.makedirs(MODELS_DIR, exist_ok=True)


# ---------------------------------------------------------------------------
# Model registry
# ---------------------------------------------------------------------------
GENRE_MODELS: dict = {}


def load_all_models():
    global GENRE_MODELS
    GENRE_MODELS = {}
    model_paths: dict[str, str] = {}

    for directory in [MODELS_DIR, LEGACY_MODELS_DIR]:
        for fname in sorted(os.listdir(directory)):
            if not fname.endswith(".pkl"):
                continue
            genre = fname[:-4]
            path = os.path.join(directory, fname)
            model_paths.setdefault(genre, path)

    for genre, path in sorted(model_paths.items()):
        try:
            with open(path, "rb") as f:
                bundle = pickle.load(f)
            GENRE_MODELS[genre] = bundle
            logging.info(
                f"Loaded [{genre}]: {type(bundle['model']).__name__} | "
                f"{bundle['train_size']} tracks | RMSE={bundle.get('cv_rmse','?')} "
                f"Spearman={bundle.get('cv_spearman','?')} | source={path}"
            )
        except Exception as e:
            logging.warning(f"Could not load {path}: {e}")
    return GENRE_MODELS


load_all_models()


# ---------------------------------------------------------------------------
# Training
# ---------------------------------------------------------------------------

def train_genre_model(df: pd.DataFrame, genre: str) -> dict:
    if "listens_per_day" not in df.columns:
        raise ValueError("CSV must have a 'listens_per_day' column for regression training.")

    drop_cols    = [c for c in METADATA_COLS if c in df.columns]
    feature_cols = [c for c in df.columns if c not in METADATA_COLS and c != "label"]

    # Log-transform target for a more normal distribution
    df["_reg_target"] = np.log1p(df["listens_per_day"])

    X = df[feature_cols].fillna(0)
    y = df["_reg_target"]

    if len(X) < 50:
        raise ValueError(f"Need at least 50 tracks to train; got {len(X)}.")

    groups = df["artist_id"] if "artist_id" in df.columns else pd.Series(range(len(df)))

    gss = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(gss.split(X, y, groups=groups))
    X_tr, X_te = X.iloc[train_idx], X.iloc[test_idx]
    y_tr, y_te = y.iloc[train_idx], y.iloc[test_idx]

    # Normalize features
    scaler = QuantileTransformer(output_distribution="normal", random_state=42)
    X_tr_scaled = scaler.fit_transform(X_tr)
    X_te_scaled = scaler.transform(X_te)
    X_all_scaled = scaler.transform(X)

    model = XGBRegressor(
        n_estimators=600,
        max_depth=5,
        learning_rate=0.03,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=42,
        eval_metric="rmse",
        n_jobs=-1,
        early_stopping_rounds=30,
    )
    model.fit(
        X_tr_scaled, y_tr,
        eval_set=[(X_te_scaled, y_te)],
        verbose=False,
    )

    preds      = model.predict(X_te_scaled)
    cv_rmse    = round(float(np.sqrt(mean_squared_error(y_te, preds))), 4)
    cv_spearman = round(float(spearmanr(y_te, preds).correlation), 4)

    def track_url_for(track_id: str) -> str:
        return f"https://www.jamendo.com/track/{track_id}" if track_id else ""

    bundle = {
        "model":         model,
        "scaler":        scaler,
        "feature_cols":  list(feature_cols),
        "train_targets": y_tr.values,   # used for percentile scoring at inference
        "train_size":    len(df),
        "cv_rmse":       cv_rmse,
        "cv_spearman":   cv_spearman,
        "genre":         genre,
        "reference_matrix": X_all_scaled.astype(np.float32),
        "reference_tracks": [
            {
                "name": str(row.get("name") or f"Track {idx + 1}"),
                "artist": str(row.get("artist_name") or row.get("artist") or row.get("artist_id") or "Unknown Artist"),
                "track_id": str(row.get("track_id") or ""),
                "listens_per_day": float(row.get("listens_per_day", 0.0) or 0.0),
                "audio_url": str(row.get("audio_url") or row.get("audiodownload") or ""),
                "track_url": track_url_for(str(row.get("track_id") or "")),
            }
            for idx, row in df.iterrows()
        ],
    }

    path = os.path.join(MODELS_DIR, f"{genre}.pkl")
    with open(path, "wb") as f:
        pickle.dump(bundle, f)

    GENRE_MODELS[genre] = bundle
    logging.info(f"Trained + saved [{genre}]: RMSE={cv_rmse} Spearman={cv_spearman}")
    return bundle


# ---------------------------------------------------------------------------
# Feature extraction
# ---------------------------------------------------------------------------

def extract_librosa_features(filepath: str, sr: int = 22050, duration: float = 60.0) -> dict | None:
    import librosa

    try:
        y, sr = librosa.load(filepath, sr=sr, duration=duration, mono=True)
    except Exception as e:
        logging.warning(f"Load failed {filepath}: {e}")
        return None

    if len(y) < sr * 5:
        return None

    feats = {}

    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=20)
    for i in range(20):
        feats[f"mfcc_{i+1}_mean"] = float(np.mean(mfcc[i]))
        feats[f"mfcc_{i+1}_std"]  = float(np.std(mfcc[i]))

    chroma = librosa.feature.chroma_stft(y=y, sr=sr, n_chroma=12)
    for i in range(12):
        feats[f"chroma_{i+1}_mean"] = float(np.mean(chroma[i]))
        feats[f"chroma_{i+1}_std"]  = float(np.std(chroma[i]))

    contrast = librosa.feature.spectral_contrast(y=y, sr=sr, n_bands=6)
    for i in range(7):
        feats[f"spectral_contrast_{i+1}_mean"] = float(np.mean(contrast[i]))
        feats[f"spectral_contrast_{i+1}_std"]  = float(np.std(contrast[i]))

    for name, fn, needs_sr in [
        ("centroid",  librosa.feature.spectral_centroid,  True),
        ("rolloff",   librosa.feature.spectral_rolloff,   True),
        ("bandwidth", librosa.feature.spectral_bandwidth, True),
        ("flatness",  librosa.feature.spectral_flatness,  False),
    ]:
        val = fn(y=y, sr=sr) if needs_sr else fn(y=y)
        feats[f"{name}_mean"] = float(np.mean(val))
        feats[f"{name}_std"]  = float(np.std(val))

    zcr = librosa.feature.zero_crossing_rate(y)
    feats["zcr_mean"] = float(np.mean(zcr))
    feats["zcr_std"]  = float(np.std(zcr))

    rms = librosa.feature.rms(y=y)
    feats["rms_mean"] = float(np.mean(rms))
    feats["rms_std"]  = float(np.std(rms))

    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    feats["tempo_bpm"] = float(np.atleast_1d(tempo)[0])

    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    feats["onset_strength_mean"] = float(np.mean(onset_env))
    feats["onset_strength_std"]  = float(np.std(onset_env))

    y_harm = librosa.effects.harmonic(y)
    tonnetz = librosa.feature.tonnetz(y=y_harm, sr=sr)
    for i in range(6):
        feats[f"tonnetz_{i+1}_mean"] = float(np.mean(tonnetz[i]))
        feats[f"tonnetz_{i+1}_std"]  = float(np.std(tonnetz[i]))

    y_harm2, y_perc = librosa.effects.hpss(y)
    feats["hpr_mean"] = float(np.mean(y_harm2 ** 2)) / (float(np.mean(y_perc ** 2)) + 1e-10)

    mel     = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=128)
    mel_db  = librosa.power_to_db(mel, ref=np.max)
    mel_flat = mel_db.ravel()
    feats["mel_mean"]     = float(np.mean(mel_flat))
    feats["mel_std"]      = float(np.std(mel_flat))
    feats["mel_skew"]     = float(stats.skew(mel_flat))
    feats["mel_kurtosis"] = float(stats.kurtosis(mel_flat))

    feats["_duration_seconds"] = len(y) / sr
    feats["_sample_rate"]      = sr
    return feats


# ---------------------------------------------------------------------------
# Prediction
# ---------------------------------------------------------------------------

def predict_popularity(feats: dict, genre: str) -> dict:
    if genre not in GENRE_MODELS:
        raise ValueError(f"No model found for genre '{genre}'.")

    bundle       = GENRE_MODELS[genre]
    feature_cols = bundle["feature_cols"]
    model        = bundle["model"]
    scaler       = bundle["scaler"]
    train_targets = bundle["train_targets"]
    reference_matrix = bundle.get("reference_matrix")
    reference_tracks = bundle.get("reference_tracks")

    row = {col: feats.get(col, 0.0) for col in feature_cols}
    X   = pd.DataFrame([row], columns=feature_cols)
    X_scaled = scaler.transform(X)

    predicted_log_listens = float(model.predict(X_scaled)[0])

    # Percentile rank against training distribution — true relative score
    score = int(round(percentileofscore(train_targets, predicted_log_listens)))
    score = min(100, max(0, score))

    if score >= 70:
        tier, tier_desc, tier_color = (
            "Hit Material",
            f"Your track ranks in the top {100 - score}% of our {genre} training set — it matches the audio fingerprint of the most-listened songs.",
            "#00ff87",
        )
    elif score >= 55:
        tier, tier_desc, tier_color = (
            "Strong Potential",
            f"Above average for {genre}. Likely to outperform most tracks in listens-per-day.",
            "#60efff",
        )
    elif score >= 45:
        tier, tier_desc, tier_color = (
            "On the Fence",
            "Right around the median. Small production tweaks could tip it either way.",
            "#ffd60a",
        )
    elif score >= 30:
        tier, tier_desc, tier_color = (
            "Below Average",
            f"The audio features lean toward the lower half of our {genre} training set.",
            "#ff9f43",
        )
    else:
        tier, tier_desc, tier_color = (
            "Needs Work",
            f"Unlikely to outperform the median {genre} track based on its current audio profile.",
            "#ff6b6b",
        )

    # Visual subscores (display only)
    rms         = feats.get("rms_mean", 0)
    bpm         = feats.get("tempo_bpm", 0)
    centroid    = feats.get("centroid_mean", 0)
    onset_m     = feats.get("onset_strength_mean", 0)
    onset_s     = feats.get("onset_strength_std", 1)
    chroma_vals = [feats.get(f"chroma_{i+1}_mean", 0) for i in range(12)]
    hpr         = feats.get("hpr_mean", 1.0)
    mel_kurt    = feats.get("mel_kurtosis", 0)
    mfcc1       = feats.get("mfcc_1_mean", 0)

    def clamp(v): return min(100, max(0, int(v)))

    subscores = {
        "energy":         clamp(np.interp(rms,      [0.01,0.05,0.10,0.18,0.25], [10,30,80,95,70])),
        "tempo":          clamp(90 if 100<=bpm<=130 else (70 if 85<=bpm<=145 else (50 if 70<=bpm<=160 else 30))),
        "danceability":   clamp(np.interp(onset_m/(onset_s+1e-8), [0.5,1.0,1.5,2.5,4.0], [20,45,70,90,80])),
        "brightness":     clamp(np.interp(centroid, [500,1500,2500,4000,6000], [20,50,85,80,55])),
        "harmony":        clamp(np.interp(float(np.std(chroma_vals)), [0.02,0.05,0.10,0.15,0.25], [20,45,75,90,70])),
        "vocal_presence": clamp(np.interp(abs(mfcc1), [50,100,200,350,500], [40,65,85,70,45])),
        "hpr":            clamp(np.interp(hpr,       [0.1,0.5,1.5,3.0,8.0], [30,60,90,75,50])),
        "dynamics":       clamp(np.interp(mel_kurt,  [-1,0,2,5,10], [30,55,80,90,70])),
    }

    dim_labels   = {"energy":"Energy","tempo":"Tempo","danceability":"Danceability",
                    "brightness":"Brightness","harmony":"Harmony","vocal_presence":"Timbre",
                    "hpr":"Mel/Perc Balance","dynamics":"Dynamics"}
    sorted_dims  = sorted(subscores.items(), key=lambda x: x[1], reverse=True)
    strengths    = [dim_labels[k] for k, _ in sorted_dims[:2]]
    improvements = [dim_labels[k] for k, _ in sorted_dims[-2:]]

    importances = model.feature_importances_
    top_idx = np.argsort(importances)[::-1][:5]
    top_features = [
        {"feature": feature_cols[i], "importance": round(float(importances[i]), 4)}
        for i in top_idx
    ]

    closest_match = None
    if reference_matrix is not None and reference_tracks:
        distances = np.linalg.norm(reference_matrix - X_scaled[0], axis=1)
        closest_idx = int(np.argmin(distances))
        matched_track = reference_tracks[closest_idx]
        similarity = round(float(100 / (1 + distances[closest_idx])), 1)
        closest_match = {
            "name": matched_track.get("name") or "Unknown Track",
            "artist": matched_track.get("artist") or "Unknown Artist",
            "track_id": matched_track.get("track_id") or None,
            "listens_per_day": round(float(matched_track.get("listens_per_day") or 0.0), 2),
            "audio_url": matched_track.get("audio_url") or None,
            "track_url": matched_track.get("track_url") or track_url_for(matched_track.get("track_id")),
            "similarity": max(0.0, min(100.0, similarity)),
        }

    return {
        "score":                   score,
        "predicted_log_listens":   round(predicted_log_listens, 4),
        "predicted_listens_per_day": round(float(np.expm1(predicted_log_listens)), 2),
        "tier":                    tier,
        "tier_desc":               tier_desc,
        "tier_color":              tier_color,
        "subscores":               subscores,
        "strengths":               strengths,
        "improvements":            improvements,
        "top_features":            top_features,
        "tempo_bpm":               round(bpm, 1),
        "duration_seconds":        round(feats.get("_duration_seconds", 0), 1),
        "model_name":              type(model).__name__,
        "cv_rmse":                 bundle["cv_rmse"],
        "cv_spearman":             bundle["cv_spearman"],
        "train_size":              bundle["train_size"],
        "genre":                   genre,
        "closest_match":           closest_match,
    }


# ---------------------------------------------------------------------------
# Routes — main app
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    genres = sorted(GENRE_MODELS.keys())
    return render_template("index.html", genres=genres)


@app.route("/genres")
def genres():
    return jsonify(sorted(GENRE_MODELS.keys()))


@app.route("/analyze", methods=["POST"])
def analyze():
    genre = request.form.get("genre", "").strip().lower()
    if not genre:
        return jsonify({"error": "No genre selected."}), 400
    if genre not in GENRE_MODELS:
        return jsonify({"error": f"No model trained for genre '{genre}' yet."}), 400
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded."}), 400

    f = request.files["file"]
    if not f.filename:
        return jsonify({"error": "Empty filename."}), 400

    ext = os.path.splitext(f.filename)[1].lower()
    if ext not in {".mp3", ".wav", ".flac", ".ogg", ".m4a"}:
        return jsonify({"error": "Unsupported format. Upload MP3, WAV, FLAC, OGG, or M4A."}), 400

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp_path = tmp.name
        f.save(tmp_path)

    try:
        logging.info(f"Analyzing [{genre}]: {f.filename}")
        feats = extract_librosa_features(tmp_path)
        if feats is None:
            return jsonify({"error": "Could not analyze audio. File may be too short or corrupted."}), 422
        result = predict_popularity(feats, genre)
        result["filename"] = f.filename
        return jsonify(result)
    except Exception as e:
        logging.exception("Analysis failed")
        return jsonify({"error": f"Analysis failed: {str(e)}"}), 500
    finally:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass


# ---------------------------------------------------------------------------
# Routes — admin / training
# ---------------------------------------------------------------------------

@app.route("/admin")
def admin():
    if not session.get("admin"):
        return redirect(url_for("admin_login"))
    models_info = []
    for genre, bundle in sorted(GENRE_MODELS.items()):
        models_info.append({
            "genre":       genre,
            "train_size":  bundle["train_size"],
            "cv_rmse":     bundle.get("cv_rmse", "—"),
            "cv_spearman": bundle.get("cv_spearman", "—"),
        })
    return render_template("admin.html", models=models_info)


@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    error = None
    if request.method == "POST":
        submitted = request.form.get("password")
        if ADMIN_PASSWORD and submitted == ADMIN_PASSWORD:
            session["admin"] = True
            return redirect(url_for("admin"))
        error = "Incorrect password."
    return render_template("login.html", error=error)


@app.route("/admin/logout")
def admin_logout():
    session.pop("admin", None)
    return redirect(url_for("index"))


@app.route("/admin/train", methods=["POST"])
def admin_train():
    # Auth removed to allow frontend "Custom" genre creation
    # if not session.get("admin"):
    #     return jsonify({"error": "Unauthorized."}), 401

    genre = request.form.get("genre", "").strip().lower().replace(" ", "_")
    if not genre:
        return jsonify({"error": "Genre name is required."}), 400
    if not genre.replace("_", "").isalnum():
        return jsonify({"error": "Genre name must be alphanumeric (underscores ok)."}), 400

    if "file" not in request.files:
        return jsonify({"error": "No CSV uploaded."}), 400

    f = request.files["file"]
    if not f.filename.endswith(".csv"):
        return jsonify({"error": "Must be a .csv file."}), 400

    with tempfile.NamedTemporaryFile(suffix=".csv", delete=False) as tmp:
        tmp_path = tmp.name
        f.save(tmp_path)

    try:
        df = pd.read_csv(tmp_path)
        logging.info(f"Training [{genre}]: {len(df)} rows, {len(df.columns)} cols from {f.filename}")
        bundle = train_genre_model(df, genre)
        return jsonify({
            "success":     True,
            "genre":       genre,
            "train_size":  bundle["train_size"],
            "cv_rmse":     bundle["cv_rmse"],
            "cv_spearman": bundle["cv_spearman"],
            "features":    len(bundle["feature_cols"]),
        })
    except Exception as e:
        logging.exception("Training failed")
        return jsonify({"error": str(e)}), 500
    finally:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass


@app.route("/admin/delete/<genre>", methods=["POST"])
def admin_delete(genre):
    payload = request.get_json(silent=True) or {}
    provided_password = payload.get("password") or request.form.get("password")

    is_password_auth = bool(ADMIN_PASSWORD) and provided_password == ADMIN_PASSWORD
    if not session.get("admin") and not is_password_auth:
        return jsonify({"error": "Unauthorized."}), 401

    removed = False
    for directory in [MODELS_DIR, LEGACY_MODELS_DIR]:
        path = os.path.join(directory, f"{genre}.pkl")
        if os.path.exists(path):
            os.remove(path)
            removed = True

    if removed:
        GENRE_MODELS.pop(genre, None)
        logging.info(f"Deleted model: {genre}")
        return jsonify({"success": True})

    return jsonify({"error": "Model not found."}), 404


if __name__ == "__main__":
    print("\n🎵  TuneTrend — Multi-Genre Song Popularity Analyzer")
    print(f"   Genres loaded: {sorted(GENRE_MODELS.keys())}")
    print(f"   Admin panel  : http://localhost:5001/admin")
    print(f"   Running at   : http://localhost:5001\n")
    app.run(debug=True, port=5001, host="0.0.0.0")
    def track_url_for(track_id: str | None) -> str | None:
        return f"https://www.jamendo.com/track/{track_id}" if track_id else None
