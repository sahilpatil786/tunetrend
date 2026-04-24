import os
import logging
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

import numpy as np
import pandas as pd
import requests
import librosa
from scipy import stats
from tqdm import tqdm

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


def download_audio(track_id: str, url: str, out_dir: str = "data/raw") -> str | None:
    os.makedirs(out_dir, exist_ok=True)
    filepath = os.path.join(out_dir, f"{track_id}.mp3")

    if os.path.exists(filepath) and os.path.getsize(filepath) > 0:
        return filepath

    try:
        resp = requests.get(url, stream=True, timeout=30)
        resp.raise_for_status()
        with open(filepath, "wb") as f:
            for chunk in resp.iter_content(chunk_size=8192):
                f.write(chunk)
        return filepath
    except Exception as e:
        logging.warning(f"Download failed for track {track_id}: {e}")
        if os.path.exists(filepath):
            os.remove(filepath)
        return None


def extract_librosa_features(filepath: str, sr: int = 22050, duration: float = 60.0) -> dict | None:
    try:
        y, sr = librosa.load(filepath, sr=sr, duration=duration, mono=True)
    except Exception as e:
        logging.warning(f"Load failed {filepath}: {e}")
        return None

    if len(y) < sr * 5:
        logging.warning(f"Clip too short (<5s): {filepath}")
        return None

    feats = {}

    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=20)
    for i in range(20):
        feats[f"mfcc_{i+1}_mean"] = float(np.mean(mfcc[i]))
        feats[f"mfcc_{i+1}_std"] = float(np.std(mfcc[i]))

    chroma = librosa.feature.chroma_stft(y=y, sr=sr, n_chroma=12)
    for i in range(12):
        feats[f"chroma_{i+1}_mean"] = float(np.mean(chroma[i]))
        feats[f"chroma_{i+1}_std"] = float(np.std(chroma[i]))

    contrast = librosa.feature.spectral_contrast(y=y, sr=sr, n_bands=6)
    for i in range(7):
        feats[f"spectral_contrast_{i+1}_mean"] = float(np.mean(contrast[i]))
        feats[f"spectral_contrast_{i+1}_std"] = float(np.std(contrast[i]))

    for name, fn, needs_sr in [
        ("centroid", librosa.feature.spectral_centroid, True),
        ("rolloff", librosa.feature.spectral_rolloff, True),
        ("bandwidth", librosa.feature.spectral_bandwidth, True),
        ("flatness", librosa.feature.spectral_flatness, False),
    ]:
        val = fn(y=y, sr=sr) if needs_sr else fn(y=y)
        feats[f"{name}_mean"] = float(np.mean(val))
        feats[f"{name}_std"] = float(np.std(val))

    zcr = librosa.feature.zero_crossing_rate(y)
    feats["zcr_mean"] = float(np.mean(zcr))
    feats["zcr_std"] = float(np.std(zcr))

    rms = librosa.feature.rms(y=y)
    feats["rms_mean"] = float(np.mean(rms))
    feats["rms_std"] = float(np.std(rms))

    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    feats["tempo_bpm"] = float(np.atleast_1d(tempo)[0])

    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    feats["onset_strength_mean"] = float(np.mean(onset_env))
    feats["onset_strength_std"] = float(np.std(onset_env))

    y_harm = librosa.effects.harmonic(y)
    tonnetz = librosa.feature.tonnetz(y=y_harm, sr=sr)
    for i in range(6):
        feats[f"tonnetz_{i+1}_mean"] = float(np.mean(tonnetz[i]))
        feats[f"tonnetz_{i+1}_std"] = float(np.std(tonnetz[i]))

    y_harm2, y_perc = librosa.effects.hpss(y)
    harm_energy = float(np.mean(y_harm2 ** 2))
    perc_energy = float(np.mean(y_perc ** 2))
    feats["hpr_mean"] = harm_energy / (perc_energy + 1e-10)

    mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=128)
    mel_db = librosa.power_to_db(mel, ref=np.max)
    mel_flat = mel_db.ravel()
    feats["mel_mean"] = float(np.mean(mel_flat))
    feats["mel_std"] = float(np.std(mel_flat))
    feats["mel_skew"] = float(stats.skew(mel_flat))
    feats["mel_kurtosis"] = float(stats.kurtosis(mel_flat))

    return feats


def _process_track(args: tuple) -> tuple:
    track_id, audiodownload, audio_url, artist_id, listens_per_day, raw_dir = args
    path = None
    for url in filter(None, [audiodownload, audio_url]):
        path = download_audio(track_id, url, out_dir=raw_dir)
        if path is not None:
            break
    if path is None:
        return track_id, "failed_download", None
    feats = extract_librosa_features(path)
    if feats is None:
        return track_id, "failed_extraction", None
    feats["track_id"] = track_id
    feats["artist_id"] = artist_id
    feats["listens_per_day"] = listens_per_day
    return track_id, "success", feats


def build_features_csv(
    metadata_path: str = "data/metadata.csv",
    raw_dir: str = "data/raw",
    out_path: str = "data/features.csv",
    num_workers: int = 4,
) -> pd.DataFrame:
    meta = pd.read_csv(metadata_path)
    logging.info(f"Loaded {len(meta)} tracks from {metadata_path}")

    rows = []
    failed_downloads = []
    failed_extraction = []

    start_ts = time.time()
    total_tracks = len(meta)

    def fmt_hms(seconds: float) -> str:
        s = max(0, int(seconds))
        h, rem = divmod(s, 3600)
        m, s = divmod(rem, 60)
        return f"{h:02d}:{m:02d}:{s:02d}"

    task_args = [
        (str(row["id"]), row.get("audiodownload"), row.get("audio_url"), row["artist_id"], row["listens_per_day"], raw_dir)
        for _, row in meta.iterrows()
    ]

    with ProcessPoolExecutor(max_workers=num_workers) as executor:
        futures = {executor.submit(_process_track, arg): arg[0] for arg in task_args}
        for i, future in enumerate(tqdm(as_completed(futures), total=total_tracks, desc="Extracting features"), start=1):
            track_id, status, feats = future.result()
            if status == "failed_download":
                failed_downloads.append(track_id)
            elif status == "failed_extraction":
                failed_extraction.append(track_id)
            else:
                rows.append(feats)

            if i % 25 == 0 or i == total_tracks:
                elapsed = time.time() - start_ts
                eta = (elapsed / i) * (total_tracks - i)
                logging.info(
                    f"Progress {i}/{total_tracks} | elapsed={fmt_hms(elapsed)} | eta={fmt_hms(eta)} "
                    f"| success={len(rows)} | failed_dl={len(failed_downloads)} | failed_feat={len(failed_extraction)}"
                )

    logging.info(f"Failed downloads: {len(failed_downloads)}, Failed extraction: {len(failed_extraction)}")
    logging.info(f"Successfully extracted: {len(rows)} tracks")

    if failed_downloads:
        failed_dl_path = os.path.join(os.path.dirname(out_path), "failed_downloads.csv")
        pd.Series(failed_downloads, name="track_id").to_csv(failed_dl_path, index=False)
        logging.info(f"Saved {len(failed_downloads)} failed download IDs to {failed_dl_path}")

    if failed_extraction:
        failed_ext_path = os.path.join(os.path.dirname(out_path), "failed_extraction.csv")
        pd.Series(failed_extraction, name="track_id").to_csv(failed_ext_path, index=False)
        logging.info(f"Saved {len(failed_extraction)} failed extraction IDs to {failed_ext_path}")

    df = pd.DataFrame(rows)
    if df.empty:
        logging.warning("No features extracted successfully; output CSV will be empty.")
        os.makedirs(os.path.dirname(out_path) if os.path.dirname(out_path) else ".", exist_ok=True)
        df.to_csv(out_path, index=False)
        total_elapsed = time.time() - start_ts
        logging.info(f"Total feature pipeline runtime: {fmt_hms(total_elapsed)}")
        return df

    threshold = meta["listens_per_day"].median()
    df["label"] = (df["listens_per_day"] >= threshold).astype(int)
    logging.info(f"Label threshold (listens/day median): {threshold:.2f}")
    logging.info(f"Class balance: {df['label'].value_counts().to_dict()}")

    os.makedirs(os.path.dirname(out_path) if os.path.dirname(out_path) else ".", exist_ok=True)
    df.to_csv(out_path, index=False)
    logging.info(f"Saved features to {out_path} - shape: {df.shape}")

    total_elapsed = time.time() - start_ts
    logging.info(f"Total feature pipeline runtime: {fmt_hms(total_elapsed)}")
    return df


if __name__ == "__main__":
    build_features_csv()
