# TuneTrend

**TuneTrend** is a genre-aware **audio popularity estimator**. You upload a track, pick a genre (each backed by its own trained model), and the server extracts rich audio features, runs an **XGBoost regressor** trained on historical listening data, and returns a **0–100 score** (percentile of predicted log listends vs. that genre’s training set), plain-language **tiers**, **interpretive subscores**, model **feature importances**, and when available a **closest matching track** from the training data.

> The score describes how much your file’s *audio fingerprint* resembles the distribution of a labeled dataset for that genre — not a promise of commercial success or “quality.”

## Repository layout

| Path | Role |
|------|------|
| `backend/` | **Flask** API: feature extraction, training, inference, optional Jinja-served admin pages. |
| `backend/models/` | Trained per-genre model bundles (`.pkl` pickes). The loader also checks the backend root for legacy pickles. |
| `frontend/client/` | **Next.js 16** + **React 19** + **TypeScript** UI: uploads, genre selection, loading and results with **Three.js** / React Three Fiber visuals. |

## How it works (high level)

1. **Upload** an audio file (MP3, WAV, FLAC, OGG, M4A).
2. **Choose a genre** that has a loaded model (or train a new one from a compatible CSV).
3. The server runs **librosa** on the file (up to ~60s of audio at 22.05 kHz) and builds a feature vector: MFCCs, chroma, spectral contrast, centroid/rolloff/bandwidth/flatness, ZCR, RMS, tempo, onset strength, tonnetz, HPSS harmonic–percussive ratio, mel-spectrogram stats, and duration metadata.
4. A **per-genre** pipeline applies a **QuantileTransformer** to features, then **XGBRegressor** predicts **log(1 + listens per day)**. The main **score** is a **percentile** of that prediction against the training target distribution for that genre, clamped 0–100.
5. The response adds **display-only** subscores (energy, tempo, danceability, etc.) derived from the raw features, **top feature importances** from the booster, and optional **nearest reference track** in feature space for interpretability.

Training uses a **GroupShuffleSplit** on **artist** (when `artist_id` is present) so test tracks do not leak from the same artist as the train set.

## Requirements

### Backend (Python)

Install a recent **Python 3.10+** and dependencies implied by `backend/app.py`, for example:

- `flask`, `flask-cors`
- `numpy`, `pandas`, `scipy`
- `scikit-learn`, `xgboost`
- `librosa` (pulls in audio stack such as `soundfile` / `audioread` on your platform)

> **FFmpeg** or other system decoders are often required for some formats; install per [librosa’s documentation](https://librosa.org/) for your OS.

### Frontend

- **Node.js 20+** recommended (Next.js 16)
- In `frontend/client/`: `npm install`

## Configuration

- **Flask** binds to `0.0.0.0:5001` in `if __name__ == "__main__"`. `MAX_CONTENT_LENGTH` is 100MB.
- **CORS** is enabled for the API.
- The Next app calls the API at **`NEXT_PUBLIC_BACKEND_URL`** (defaults to `http://127.0.0.1:5001` in `page.tsx`).

  Example (development):

  ```bash
  export NEXT_PUBLIC_BACKEND_URL=http://127.0.0.1:5001
  ```

## Run locally

### 1. Backend

From `backend/`:

```bash
python app.py
```

Health check: `GET /genres` should return a JSON list of available genre slugs (empty until models exist).

### 2. Frontend (Next.js)

From `frontend/client/`:

```bash
npm run dev
```

Open the app URL shown in the terminal (typically [http://localhost:3000](http://localhost:3000)).

### Main HTTP endpoints (API)

| Method & path | Purpose |
|---------------|---------|
| `GET /genres` | List available genre model keys. |
| `POST /analyze` | Form: `file` (audio) + `genre` → JSON with score, tier, subscores, `top_features`, `closest_match`, `cv_rmse`, `cv_spearman`, etc. |
| `POST /admin/train` | Form: `file` (CSV) + `genre` → train/save a new `.pkl` (see **Training CSV** below). |
| `POST /admin/delete/<genre>` | Delete a model (session admin or password in body/form per code). |
| `GET /`, `GET /admin` | Jinja pages if your deployment places templates where Flask can resolve `render_template` (see your layout). |

## Training data (CSV)

- Minimum **50 rows** per training run.
- Must include a **`listens_per_day`** column (regression target; internally log-transformed).
- Metadata columns (e.g. `track_id`, `artist_id`, `name`, `release_date`, `audio_url`, etc.) are stripped; remaining numeric columns are treated as **features** and must be **compatible with what inference produces** (same names and semantic meaning as the librosa pipeline) for predictions to be meaningful.
- Training is saved to `backend/models/<genre>.pkl`.

## Security note for production

The repository contains **default secrets and passwords in source** (Flask `secret_key`, admin password, etc.). **Change these** and use environment variables before any public deployment.

## Tech stack (summary)

- **Backend:** Flask, scikit-learn (QuantileTransformer, GroupShuffleSplit), XGBoost, librosa, NumPy/SciPy/pandas  
- **Frontend:** Next.js, React, TypeScript, Tailwind CSS 4, Motion, Lucide, Three.js & React Three Fiber  

## License

Add a `LICENSE` file in the repo if you want an explicit open-source terms (this project does not ship one by default in this tree).

## Acknowledgments

Datasets and inspiration often trace to community music metadata and listening statistics (e.g. **Jamendo**-style open audio); exact data sources are defined by the CSVs you use to train each genre.
