import os
import time
import logging
from datetime import date

import numpy as np
import requests
import pandas as pd

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

JAMENDO_BASE = "https://api.jamendo.com/v3.0/tracks/"
JAMENDO_CLIENT_ID = "11639d28"  # paste your client ID here


def fetch_tracks_page(session: requests.Session, offset: int, tag: str, client_id: str, order: str) -> list:
    params = {
        "client_id": client_id,
        "format": "json",
        "limit": 200,
        "offset": offset,
        "tags": tag,
        "include": "stats+musicinfo",
        "order": order,
    }
    resp = session.get(JAMENDO_BASE, params=params, timeout=30)
    resp.raise_for_status()
    data = resp.json()
    if data.get("headers", {}).get("status") == "failed":
        raise RuntimeError(f"Jamendo API error: {data['headers'].get('error_message')}")
    logging.debug(f"API response headers: {data.get('headers', {})}")
    time.sleep(1.0)
    return data.get("results", [])


def compute_listens_per_day(df: pd.DataFrame) -> pd.DataFrame:
    today = pd.Timestamp(date.today())
    df["release_date"] = pd.to_datetime(df["releasedate"], errors="coerce")
    df["days_since_upload"] = (today - df["release_date"]).dt.days.clip(lower=1)
    df["listens_per_day"] = df["listened_total"] / df["days_since_upload"]
    df["log_listened_total"] = np.log1p(df["listened_total"])
    return df


def _collect_cohort(
    session: requests.Session,
    client_id: str,
    tag: str,
    order: str,
    target_n: int,
    max_per_artist: int,
    min_listens: int,
    min_days: int | None,
    max_days: int | None,
    start_offset: int = 0,
) -> list:
    today = date.today()
    collected = []
    artist_counts: dict = {}
    offset = start_offset

    while len(collected) < target_n:
        logging.info(f"[{order}] Fetching offset={offset}, collected={len(collected)}")
        results = fetch_tracks_page(session, offset, tag, client_id, order)

        if not results:
            logging.info(f"[{order}] API returned no more results.")
            break

        for track in results:
            if not track.get("audiodownload"):
                continue

            stats = track.get("stats", {})
            total_listens = stats.get("rate_listened_total", 0)
            if total_listens < min_listens:
                continue

            if min_days is not None or max_days is not None:
                release_date = pd.to_datetime(track.get("releasedate"), errors="coerce")
                if pd.isna(release_date):
                    continue
                days_old = (today - release_date.date()).days
                if min_days is not None and days_old < min_days:
                    continue
                if max_days is not None and days_old > max_days:
                    continue

            aid = track.get("artist_id", "")
            if artist_counts.get(aid, 0) >= max_per_artist:
                continue
            artist_counts[aid] = artist_counts.get(aid, 0) + 1

            musicinfo = track.get("musicinfo") or {}
            tags = musicinfo.get("tags") or {}
            collected.append({
                "id": track.get("id"),
                "name": track.get("name"),
                "duration": track.get("duration"),
                "releasedate": track.get("releasedate"),
                "artist_id": track.get("artist_id"),
                "album_id": track.get("album_id"),
                "listened_total": total_listens,
                "audiodownload": track.get("audiodownload"),
                "audio_url": track.get("audio"),
                "cohort": order,
                "vocalinstrumental": musicinfo.get("vocalinstrumental", ""),
                "lang": musicinfo.get("lang", ""),
                "gender": musicinfo.get("gender", ""),
                "acousticelectric": musicinfo.get("acousticelectric", ""),
                "speed": musicinfo.get("speed", ""),
                "genres": "|".join(tags.get("genres") or []),
                "instruments": "|".join(tags.get("instruments") or []),
                "vartags": "|".join(tags.get("vartags") or []),
            })

            if len(collected) >= target_n:
                break

        offset += 200

    return collected


def collect_metadata(
    popular_n: int = 400,
    latest_n: int = 600,
    max_per_artist: int = 3,
    tag: str = "pop",
    out_path: str = "data/metadata.csv",
    min_listens: int = 100,
    min_days: int = 14,
    max_days: int = 360,
) -> pd.DataFrame:
    client_id = JAMENDO_CLIENT_ID or os.environ.get("JAMENDO_CLIENT_ID")
    if not client_id:
        raise EnvironmentError("Set JAMENDO_CLIENT_ID at the top of this file or as an environment variable.")

    os.makedirs(os.path.dirname(out_path) if os.path.dirname(out_path) else ".", exist_ok=True)

    with requests.Session() as session:
        logging.info(f"Collecting {popular_n} popular tracks (starting at offset 400)...")
        popular = _collect_cohort(
            session, client_id, tag,
            order="popularity_total",
            target_n=popular_n,
            max_per_artist=max_per_artist,
            min_listens=min_listens,
            min_days=None,
            max_days=None,
            start_offset=400,
        )

        logging.info(f"Collecting {latest_n} latest tracks (min_days={min_days}, max_days={max_days}, min_listens={min_listens})...")
        latest = _collect_cohort(
            session, client_id, tag,
            order="releasedate_desc",
            target_n=latest_n,
            max_per_artist=max_per_artist,
            min_listens=min_listens,
            min_days=min_days,
            max_days=max_days,
        )

    collected = popular + latest
    if not collected:
        logging.warning("No tracks collected. Check your JAMENDO_CLIENT_ID and tag value.")
        return pd.DataFrame()

    df = pd.DataFrame(collected)
    df = df.drop_duplicates(subset="id")
    df = compute_listens_per_day(df)

    keep_cols = [
        "id", "name", "duration", "releasedate", "artist_id", "album_id",
        "listened_total", "audiodownload", "audio_url", "cohort",
        "vocalinstrumental", "lang", "gender", "acousticelectric", "speed",
        "genres", "instruments", "vartags",
        "listens_per_day", "log_listened_total", "days_since_upload",
    ]
    df = df[keep_cols]
    df.to_csv(out_path, index=False)
    logging.info(f"Saved {len(df)} tracks to {out_path} (popular={len(popular)}, latest={len(latest)})")
    logging.info(f"Unique artists: {df['artist_id'].nunique()}, Max songs/artist: {df['artist_id'].value_counts().max()}")
    return df


if __name__ == "__main__":
    collect_metadata()
