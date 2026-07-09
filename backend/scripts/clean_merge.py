"""
clean_merge.py
──────────────
Reads the raw TMDB JSON files + credits/keywords caches, cleans and merges
everything into the `movies` table in SQLite. Also builds the `content_soup`
field used by TF-IDF content-based filtering.

Run AFTER:
    python scripts/fetch_tmdb.py
    python scripts/build_id_mapping.py

Run:
    python scripts/clean_merge.py

Outputs:
    data/netflix.db  →  movies table populated
"""

import json
import logging
import re
import sqlite3
from pathlib import Path

import pandas as pd

log = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%H:%M:%S",
)

# ── Paths ────────────────────────────────────────────────────────────────────
DATA_DIR = Path(__file__).parent.parent / "data"
RAW_DIR = DATA_DIR / "raw"
DB_PATH = DATA_DIR / "netflix.db"

POSTER_BASE = "https://image.tmdb.org/t/p/w500"
BACKDROP_BASE = "https://image.tmdb.org/t/p/original"


# ── Helpers ──────────────────────────────────────────────────────────────────
def _clean_token(text: str) -> str:
    """Remove spaces and special chars — ensures multi-word names are single tokens in TF-IDF."""
    return re.sub(r"[^a-zA-Z0-9]", "", text).lower()


def _build_soup(genres: list, cast: list, director: str, keywords: list, overview: str) -> str:
    """Build the combined text field used for TF-IDF vectorization."""
    parts = []
    parts += [_clean_token(g) for g in genres]
    parts += [_clean_token(c) for c in cast[:5]]
    if director:
        parts.append(_clean_token(director))
    parts += [_clean_token(k) for k in keywords[:10]]
    # Overview: keep as-is (natural language, not tokenized like tags)
    if overview:
        parts.append(overview.lower())
    return " ".join(parts)


def _load_json(path: Path) -> dict | list:
    if not path.exists():
        return {}
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


# ── Build movies DataFrame ────────────────────────────────────────────────────
def build_movies_df() -> pd.DataFrame:
    log.info("Loading raw movie lists…")
    hollywood_raw: list = _load_json(RAW_DIR / "hollywood_raw.json")  # type: ignore
    bollywood_raw: list = _load_json(RAW_DIR / "bollywood_raw.json")  # type: ignore

    if not hollywood_raw and not bollywood_raw:
        log.warning(
            "No raw movie data found in data/raw/. "
            "Run fetch_tmdb.py first (requires TMDB API key)."
        )
        return pd.DataFrame()

    credits_cache: dict = _load_json(RAW_DIR / "credits_cache.json")  # type: ignore
    keywords_cache: dict = _load_json(RAW_DIR / "keywords_cache.json")  # type: ignore

    rows = []
    for raw_list, industry_tag in [(hollywood_raw, "hollywood"), (bollywood_raw, "bollywood")]:
        for m in raw_list:
            tmdb_id = str(m.get("id", ""))
            credits = credits_cache.get(tmdb_id, {})
            keywords = keywords_cache.get(tmdb_id, [])

            genres = [g["name"] for g in m.get("genre_ids_named", [])] if "genre_ids_named" in m else []
            # genre_ids come as ints from /discover — we'll resolve them after
            genre_ids = m.get("genre_ids", [])

            cast = credits.get("cast", [])
            director = credits.get("director", "")
            overview = (m.get("overview") or "").strip()
            poster_path = m.get("poster_path") or ""
            backdrop_path = m.get("backdrop_path") or ""

            row = {
                "movie_id": tmdb_id,
                "title": m.get("title", ""),
                "original_language": m.get("original_language", ""),
                "industry": industry_tag,
                "genre_ids": genre_ids,         # will be resolved below
                "genres": genres,
                "cast": cast,
                "director": director,
                "keywords": keywords,
                "overview": overview,
                "release_date": m.get("release_date", ""),
                "poster_path": f"{POSTER_BASE}{poster_path}" if poster_path else "",
                "backdrop_path": f"{BACKDROP_BASE}{backdrop_path}" if backdrop_path else "",
                "vote_average": float(m.get("vote_average", 0.0)),
                "popularity": float(m.get("popularity", 0.0)),
            }
            rows.append(row)

    df = pd.DataFrame(rows)
    log.info("Raw rows loaded: %d", len(df))
    return df


# ── Resolve genre IDs → names ─────────────────────────────────────────────────
GENRE_MAP = {
    28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy",
    80: "Crime", 99: "Documentary", 18: "Drama", 10751: "Family",
    14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music",
    9648: "Mystery", 10749: "Romance", 878: "Science Fiction",
    10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western",
}


def resolve_genres(df: pd.DataFrame) -> pd.DataFrame:
    """Convert genre_ids (list of ints) to genre names where genres list is empty."""
    def _resolve(row):
        if row["genres"]:
            return row["genres"]
        return [GENRE_MAP.get(gid, str(gid)) for gid in (row["genre_ids"] or [])]

    df["genres"] = df.apply(_resolve, axis=1)
    return df


# ── Clean ─────────────────────────────────────────────────────────────────────
def clean_df(df: pd.DataFrame) -> pd.DataFrame:
    # Drop movies with no title or overview
    before = len(df)
    df = df[df["title"].str.strip().astype(bool)]
    df = df[df["overview"].str.strip().astype(bool)]
    log.info("Dropped %d movies with missing title/overview (kept %d)", before - len(df), len(df))

    # Resolve genre IDs
    df = resolve_genres(df)

    # Build content_soup
    df["content_soup"] = df.apply(
        lambda r: _build_soup(r["genres"], r["cast"], r["director"], r["keywords"], r["overview"]),
        axis=1,
    )

    # Serialize list fields to JSON strings for SQLite storage
    for col in ["genres", "cast", "keywords"]:
        df[col] = df[col].apply(json.dumps)

    # Drop helper columns
    df = df.drop(columns=["genre_ids"], errors="ignore")

    # Deduplicate on movie_id
    df = df.drop_duplicates(subset=["movie_id"])

    log.info("Final clean dataset: %d movies", len(df))
    return df


# ── Write to SQLite ───────────────────────────────────────────────────────────
def write_to_db(df: pd.DataFrame) -> None:
    conn = sqlite3.connect(DB_PATH)

    # Create users table if it doesn't exist
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY,
            display_name TEXT NOT NULL DEFAULT 'User',
            user_type TEXT NOT NULL DEFAULT 'guest',
            watch_history TEXT NOT NULL DEFAULT '[]',
            liked_movies TEXT NOT NULL DEFAULT '[]',
            watchlist TEXT NOT NULL DEFAULT '[]',
            preferred_industry TEXT NOT NULL DEFAULT 'all',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    df.to_sql("movies", conn, if_exists="replace", index=False)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_movie_id ON movies(movie_id)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_industry ON movies(industry)")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_popularity ON movies(popularity)")
    conn.commit()
    conn.close()
    log.info("✅  movies and users tables written to %s", DB_PATH)


# ── Main ─────────────────────────────────────────────────────────────────────
def main():
    df = build_movies_df()
    if df.empty:
        log.warning("No data to process. Add TMDB API key and re-run fetch_tmdb.py first.")
        return

    df = clean_df(df)
    write_to_db(df)
    log.info("Done. Run train_models.py next.")


if __name__ == "__main__":
    main()
