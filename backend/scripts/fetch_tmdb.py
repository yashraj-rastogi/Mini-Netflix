"""
fetch_tmdb.py
─────────────
Pulls movie metadata from the TMDB API for both Hollywood and Bollywood films.
Caches raw JSON responses locally to avoid exhausting API limits on re-runs.

Run:
    python scripts/fetch_tmdb.py

Outputs:
    data/raw/hollywood_raw.json
    data/raw/bollywood_raw.json
    data/raw/credits_cache.json   (cast + director per movie)
    data/raw/keywords_cache.json  (keywords per movie)
"""

import os
import json
import time
import logging
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

# ── Config ──────────────────────────────────────────────────────────────────
TMDB_API_KEY = os.getenv("TMDB_API_KEY", "")
TMDB_BASE = "https://api.themoviedb.org/3"

RAW_DIR = Path(__file__).parent.parent / "data" / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)

TARGET_MOVIES = 2500          # per industry (set lower until key added)
MAX_PAGES = 500               # TMDB caps discover at 500 pages
RATE_LIMIT_DELAY = 0.26       # ~4 req/s, well within TMDB free tier (40/s)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)


# ── Helpers ──────────────────────────────────────────────────────────────────
def _get(endpoint: str, params: dict) -> dict | None:
    """TMDB GET with basic error handling and rate-limit delay."""
    if not TMDB_API_KEY:
        raise EnvironmentError(
            "TMDB_API_KEY is not set. Copy .env.example → .env and add your key."
        )
    params["api_key"] = TMDB_API_KEY
    url = f"{TMDB_BASE}/{endpoint}"
    try:
        resp = requests.get(url, params=params, timeout=10)
        resp.raise_for_status()
        time.sleep(RATE_LIMIT_DELAY)
        return resp.json()
    except requests.HTTPError as e:
        log.warning("HTTP %s for %s — skipping", resp.status_code, url)
        return None
    except Exception as e:
        log.error("Request failed: %s", e)
        return None


def _load_cache(path: Path) -> dict:
    if path.exists():
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def _save_cache(data: dict, path: Path) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)


# ── Discover movies ──────────────────────────────────────────────────────────
def fetch_discover(language: str, region: str | None = None, max_movies: int = TARGET_MOVIES) -> list[dict]:
    """
    Paginate through TMDB /discover/movie for a given language.
    Returns a flat list of movie objects (may have duplicates removed by caller).
    """
    movies: list[dict] = []
    page = 1
    params = {
        "with_original_language": language,
        "sort_by": "popularity.desc",
        "vote_count.gte": 50,           # filter out near-zero vote movies
        "page": page,
    }
    if region:
        params["region"] = region

    log.info("Fetching language=%s region=%s …", language, region or "global")

    while len(movies) < max_movies and page <= MAX_PAGES:
        params["page"] = page
        data = _get("discover/movie", params.copy())
        if not data or "results" not in data:
            break
        batch = data["results"]
        if not batch:
            break
        movies.extend(batch)
        total_pages = data.get("total_pages", 1)
        log.info("  page %d/%d — collected %d movies so far", page, min(total_pages, MAX_PAGES), len(movies))
        if page >= total_pages:
            break
        page += 1

    # Deduplicate by id
    seen = set()
    unique = []
    for m in movies:
        if m["id"] not in seen:
            seen.add(m["id"])
            unique.append(m)

    log.info("Fetched %d unique %s movies", len(unique), language)
    return unique[:max_movies]


# ── Credits & Keywords ───────────────────────────────────────────────────────
def fetch_credits(movie_ids: list[int], cache_path: Path) -> dict:
    """Returns {tmdb_id: {cast: [...], director: '...'}} for all movie_ids."""
    cache = _load_cache(cache_path)
    missing = [mid for mid in movie_ids if str(mid) not in cache]
    log.info("Fetching credits for %d movies (%d cached)…", len(missing), len(cache))

    for i, mid in enumerate(missing):
        data = _get(f"movie/{mid}/credits", {})
        if data is None:
            continue
        cast_names = [c["name"] for c in data.get("cast", [])[:5]]
        crew = data.get("crew", [])
        directors = [c["name"] for c in crew if c.get("job") == "Director"]
        cache[str(mid)] = {
            "cast": cast_names,
            "director": directors[0] if directors else "",
        }
        if (i + 1) % 100 == 0:
            _save_cache(cache, cache_path)
            log.info("  … credits progress: %d/%d", i + 1, len(missing))

    _save_cache(cache, cache_path)
    return cache


def fetch_keywords(movie_ids: list[int], cache_path: Path) -> dict:
    """Returns {tmdb_id: [keyword_name, ...]} for all movie_ids."""
    cache = _load_cache(cache_path)
    missing = [mid for mid in movie_ids if str(mid) not in cache]
    log.info("Fetching keywords for %d movies (%d cached)…", len(missing), len(cache))

    for i, mid in enumerate(missing):
        data = _get(f"movie/{mid}/keywords", {})
        if data is None:
            continue
        keywords = [k["name"] for k in data.get("keywords", [])[:10]]
        cache[str(mid)] = keywords
        if (i + 1) % 100 == 0:
            _save_cache(cache, cache_path)
            log.info("  … keywords progress: %d/%d", i + 1, len(missing))

    _save_cache(cache, cache_path)
    return cache


# ── Main ─────────────────────────────────────────────────────────────────────
def main():
    if not TMDB_API_KEY:
        log.error(
            "No TMDB_API_KEY found. Add it to backend/.env (copy from .env.example) "
            "and re-run this script. Exiting."
        )
        return

    # 1. Fetch Hollywood (en) and Bollywood (hi, IN)
    hollywood = fetch_discover(language="en", max_movies=2500)
    bollywood = fetch_discover(language="hi", region="IN", max_movies=1500)

    # Save raw movie lists
    with open(RAW_DIR / "hollywood_raw.json", "w", encoding="utf-8") as f:
        json.dump(hollywood, f, ensure_ascii=False)
    with open(RAW_DIR / "bollywood_raw.json", "w", encoding="utf-8") as f:
        json.dump(bollywood, f, ensure_ascii=False)
    log.info("Saved raw movie lists → data/raw/")

    # 2. Fetch credits and keywords for all movies
    all_movies = hollywood + bollywood
    all_ids = [m["id"] for m in all_movies]

    fetch_credits(all_ids, RAW_DIR / "credits_cache.json")
    fetch_keywords(all_ids, RAW_DIR / "keywords_cache.json")

    log.info("✅  Data fetch complete. Run clean_merge.py next.")


if __name__ == "__main__":
    main()
