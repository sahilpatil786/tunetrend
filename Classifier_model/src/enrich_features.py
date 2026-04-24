import os
import logging

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

SCALAR_TAG_COLS = ["vocalinstrumental", "lang", "gender", "acousticelectric", "speed"]
LIST_TAG_COLS = ["genres", "instruments", "vartags"]

AUDIO_FEATURE_PREFIXES = (
    "mfcc_", "chroma_", "spectral_contrast_", "centroid_", "rolloff_",
    "bandwidth_", "flatness_", "zcr_", "rms_", "tempo_", "onset_",
    "tonnetz_", "hpr_", "mel_",
)


def encode_scalar_tags(meta: pd.DataFrame) -> pd.DataFrame:
    frames = []
    for col in SCALAR_TAG_COLS:
        if col not in meta.columns:
            continue
        dummies = pd.get_dummies(meta[col].fillna("").astype(str), prefix=col).astype(int)
        empty_col = f"{col}_"
        if empty_col in dummies.columns:
            dummies = dummies.drop(columns=[empty_col])
        frames.append(dummies)
    return pd.concat([meta[["id"]]] + frames, axis=1) if frames else meta[["id"]]


def encode_list_tags(meta: pd.DataFrame, min_track_count: int = 5) -> pd.DataFrame:
    frames = [meta[["id"]]]
    for col in LIST_TAG_COLS:
        if col not in meta.columns:
            continue
        exploded = meta[["id", col]].copy()
        exploded[col] = exploded[col].fillna("").astype(str)
        exploded = exploded.assign(**{col: exploded[col].str.split("|")}).explode(col)
        exploded = exploded[exploded[col].str.strip() != ""]

        # Keep only tags that appear in enough tracks
        counts = exploded[col].value_counts()
        common = counts[counts >= min_track_count].index
        exploded = exploded[exploded[col].isin(common)]

        if exploded.empty:
            continue

        dummies = pd.get_dummies(exploded[col], prefix=col).astype(int)
        dummies["id"] = exploded["id"].values
        multi_hot = dummies.groupby("id").max().reset_index()
        frames.append(multi_hot)

    result = frames[0]
    for frame in frames[1:]:
        result = result.merge(frame, on="id", how="left")
    return result


def add_cohort_feature(meta: pd.DataFrame) -> pd.DataFrame:
    out = meta[["id"]].copy()
    if "cohort" in meta.columns:
        out["is_latest_cohort"] = (meta["cohort"] == "releasedate_desc").astype(int)
    return out


def add_clusters(features_df: pd.DataFrame, n_clusters: int = 4) -> pd.Series:
    audio_cols = [c for c in features_df.columns if c.startswith(AUDIO_FEATURE_PREFIXES)]
    X_audio = features_df[audio_cols].fillna(0)

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_audio)

    km = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    labels = km.fit_predict(X_scaled)

    cluster_series = pd.Series(labels, index=features_df.index, name="cluster")
    logging.info("Cluster distribution:")
    print(cluster_series.value_counts().sort_index().to_string())
    return cluster_series


def enrich(
    features_path: str = "data/features.csv",
    metadata_path: str = "data/metadata.csv",
    out_path: str = "data/features_enriched.csv",
    n_clusters: int = 4,
    min_tag_count: int = 5,
) -> pd.DataFrame:
    features = pd.read_csv(features_path)
    meta = pd.read_csv(metadata_path)
    logging.info(f"Loaded {len(features)} rows from features, {len(meta)} rows from metadata")

    scalar_encoded = encode_scalar_tags(meta)
    list_encoded = encode_list_tags(meta, min_track_count=min_tag_count)
    cohort_encoded = add_cohort_feature(meta)

    numeric_meta = meta[["id", "log_listened_total"]].copy() if "log_listened_total" in meta.columns else meta[["id"]]

    tag_features = scalar_encoded.merge(list_encoded, on="id", how="left")
    tag_features = tag_features.merge(cohort_encoded, on="id", how="left")
    tag_features = tag_features.merge(numeric_meta, on="id", how="left")
    tag_features = tag_features.rename(columns={"id": "track_id"})

    enriched = features.merge(tag_features, on="track_id", how="left")

    # Fill missing tag dummies with 0
    tag_cols = [c for c in enriched.columns if c not in features.columns or c == "track_id"]
    enriched[tag_cols] = enriched[tag_cols].fillna(0)

    enriched["cluster"] = add_clusters(enriched, n_clusters=n_clusters)

    os.makedirs(os.path.dirname(out_path) if os.path.dirname(out_path) else ".", exist_ok=True)
    enriched.to_csv(out_path, index=False)
    logging.info(f"Saved enriched features to {out_path} — shape: {enriched.shape}")
    return enriched


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Enrich audio features with tags and clustering.")
    parser.add_argument("--features", default="data/features.csv")
    parser.add_argument("--metadata", default="data/metadata.csv")
    parser.add_argument("--out", default="data/features_enriched.csv")
    parser.add_argument("--n-clusters", type=int, default=4)
    parser.add_argument("--min-tag-count", type=int, default=5, help="Min tracks a tag must appear in to be kept")
    args = parser.parse_args()

    enrich(
        features_path=args.features,
        metadata_path=args.metadata,
        out_path=args.out,
        n_clusters=args.n_clusters,
        min_tag_count=args.min_tag_count,
    )
