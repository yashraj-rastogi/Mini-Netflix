"""
build_id_mapping.py
────────────────────
Downloads the MovieLens ml-latest-small dataset (if not already cached),
then builds the movielens_id ↔ tmdb_id lookup table in SQLite.

This mapping is the critical bridge between:
  - MovieLens ratings (used to train the SVD collaborative filtering model)
  - TMDB movie IDs (used as the primary key everywhere else in the app)

Run:
    python scripts/build_id_mapping.py

Outputs:
    data/movielens/   (downloaded + extracted dataset)
    data/netflix.db   (id_mapping table populated)
"""

import io
import logging
import sqlite3
import zipfile
from pathlib import Path

import pandas as pd
import requests

log = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%H:%M:%S",
)

# ── Paths ────────────────────────────────────────────────────────────────────
DATA_DIR = Path(__file__).parent.parent / "data"
ML_DIR = DATA_DIR / "movielens"
DB_PATH = DATA_DIR / "netflix.db"

MOVIELENS_URL = "https://files.grouplens.org/datasets/movielens/ml-latest-small.zip"


# ── Download MovieLens ────────────────────────────────────────────────────────
def download_movielens() -> None:
    if ML_DIR.exists() and (ML_DIR / "ml-latest-small" / "links.csv").exists():
        log.info("MovieLens already downloaded — skipping download.")
        return

    log.info("Downloading MovieLens ml-latest-small (~1 MB)…")
    ML_DIR.mkdir(parents=True, exist_ok=True)
    resp = requests.get(MOVIELENS_URL, timeout=60)
    resp.raise_for_status()

    with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
        zf.extractall(ML_DIR)
    log.info("MovieLens extracted → %s", ML_DIR)


# ── Build ID mapping ─────────────────────────────────────────────────────────
def build_mapping() -> None:
    links_path = ML_DIR / "ml-latest-small" / "links.csv"
    if not links_path.exists():
        raise FileNotFoundError(f"links.csv not found at {links_path}. Run download first.")

    log.info("Loading links.csv…")
    links = pd.read_csv(links_path)

    # Drop rows where tmdbId is missing
    links = links.dropna(subset=["tmdbId"])
    links["tmdbId"] = links["tmdbId"].astype(int)
    links = links.rename(columns={"movieId": "movielens_id", "tmdbId": "tmdb_id"})
    mapping_df = links[["movielens_id", "tmdb_id"]]

    log.info("Found %d movielens→tmdb mappings", len(mapping_df))

    # Write to SQLite
    conn = sqlite3.connect(DB_PATH)
    mapping_df.to_sql("id_mapping", conn, if_exists="replace", index=False)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_tmdb ON id_mapping(tmdb_id)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_ml ON id_mapping(movielens_id)")
    conn.commit()
    conn.close()
    log.info("✅  id_mapping table written to %s", DB_PATH)


# ── Also save ratings ─────────────────────────────────────────────────────────
def save_ratings() -> None:
    ratings_path = ML_DIR / "ml-latest-small" / "ratings.csv"
    if not ratings_path.exists():
        log.warning("ratings.csv not found — skipping ratings table.")
        return

    log.info("Loading ratings.csv…")
    ratings = pd.read_csv(ratings_path)
    log.info("Loaded %d ratings", len(ratings))

    conn = sqlite3.connect(DB_PATH)
    ratings.to_sql("ratings", conn, if_exists="replace", index=False)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_ratings_user ON ratings(userId)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_ratings_movie ON ratings(movieId)")
    conn.commit()
    conn.close()
    log.info("✅  ratings table written (%d rows)", len(ratings))


# ── Main ──────────────────────────────────────────────────────────────────────
def main():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    download_movielens()
    build_mapping()
    save_ratings()
    log.info("Done. Run clean_merge.py next.")


if __name__ == "__main__":
    main()
