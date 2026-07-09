"""
database.py
───────────
SQLite connection helpers and query utilities.
All DB access in the API goes through this module.
"""

import json
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
import os

load_dotenv()

DB_PATH = Path(os.getenv("DATABASE_PATH", "./data/netflix.db"))


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # rows behave like dicts
    # Migration: add watchlist column if it doesn't exist
    try:
        conn.execute("ALTER TABLE users ADD COLUMN watchlist TEXT NOT NULL DEFAULT '[]'")
        conn.commit()
    except sqlite3.OperationalError:
        pass
    return conn


def _row_to_dict(row: sqlite3.Row) -> dict:
    d = dict(row)
    # Deserialize JSON columns
    for col in ["genres", "cast", "keywords"]:
        if col in d and isinstance(d[col], str):
            try:
                d[col] = json.loads(d[col])
            except (json.JSONDecodeError, TypeError):
                d[col] = []
    return d


# ── Movie queries ──────────────────────────────────────────────────────────────
def get_trending(industry: str = "all", limit: int = 40) -> list[dict]:
    conn = get_conn()
    if industry in ("hollywood", "bollywood"):
        rows = conn.execute(
            "SELECT * FROM movies WHERE industry = ? ORDER BY popularity DESC LIMIT ?",
            (industry, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM movies ORDER BY popularity DESC LIMIT ?",
            (limit,),
        ).fetchall()
    conn.close()
    return [_row_to_dict(r) for r in rows]


def get_movie_by_id(movie_id: str) -> dict | None:
    conn = get_conn()
    row = conn.execute(
        "SELECT * FROM movies WHERE movie_id = ?", (movie_id,)
    ).fetchone()
    conn.close()
    return _row_to_dict(row) if row else None


def get_movies_by_ids(movie_ids: list[str]) -> list[dict]:
    if not movie_ids:
        return []
    conn = get_conn()
    placeholders = ",".join("?" for _ in movie_ids)
    rows = conn.execute(
        f"SELECT * FROM movies WHERE movie_id IN ({placeholders})",
        movie_ids,
    ).fetchall()
    conn.close()
    
    # Preserve input order
    movie_dict = {_row_to_dict(r)["movie_id"]: _row_to_dict(r) for r in rows}
    return [movie_dict[mid] for mid in movie_ids if mid in movie_dict]


def search_movies(query: str, industry: str = "all", limit: int = 30) -> list[dict]:
    q = f"%{query.lower()}%"
    conn = get_conn()
    if industry in ("hollywood", "bollywood"):
        rows = conn.execute(
            """SELECT * FROM movies
               WHERE (LOWER(title) LIKE ? OR LOWER(content_soup) LIKE ?)
                 AND industry = ?
               ORDER BY popularity DESC LIMIT ?""",
            (q, q, industry, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            """SELECT * FROM movies
               WHERE LOWER(title) LIKE ? OR LOWER(content_soup) LIKE ?
               ORDER BY popularity DESC LIMIT ?""",
            (q, q, limit),
        ).fetchall()
    conn.close()
    return [_row_to_dict(r) for r in rows]


def get_movies_by_genre(genre: str, industry: str = "all", limit: int = 20) -> list[dict]:
    conn = get_conn()
    like = f"%{genre}%"
    if industry in ("hollywood", "bollywood"):
        rows = conn.execute(
            "SELECT * FROM movies WHERE genres LIKE ? AND industry = ? ORDER BY popularity DESC LIMIT ?",
            (like, industry, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM movies WHERE genres LIKE ? ORDER BY popularity DESC LIMIT ?",
            (like, limit),
        ).fetchall()
    conn.close()
    return [_row_to_dict(r) for r in rows]


def get_all_movie_ids() -> list[str]:
    conn = get_conn()
    rows = conn.execute("SELECT movie_id FROM movies").fetchall()
    conn.close()
    return [r["movie_id"] for r in rows]


# ── User queries ──────────────────────────────────────────────────────────────
def get_user(user_id: str) -> dict | None:
    conn = get_conn()
    row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
    conn.close()
    if not row:
        return None
    d = dict(row)
    for col in ["watch_history", "liked_movies", "watchlist"]:
        if col in d and isinstance(d[col], str):
            try:
                d[col] = json.loads(d[col])
            except Exception:
                d[col] = []
        elif col not in d:
            d[col] = []
    return d


def create_user(user_id: str, display_name: str, user_type: str, preferred_industry: str, liked_movies: list) -> dict:
    conn = get_conn()
    conn.execute(
        """INSERT INTO users (user_id, display_name, user_type, preferred_industry, liked_movies, watchlist)
           VALUES (?, ?, ?, ?, ?, '[]')""",
        (user_id, display_name, user_type, preferred_industry, json.dumps(liked_movies)),
    )
    conn.commit()
    conn.close()
    return get_user(user_id)  # type: ignore


def update_user_interaction(user_id: str, movie_id: str, interaction_type: str) -> None:
    user = get_user(user_id)
    if not user:
        return

    conn = get_conn()
    if interaction_type == "like":
        liked = user["liked_movies"]
        if movie_id not in liked:
            liked.append(movie_id)
        else:
            liked.remove(movie_id)
        conn.execute(
            "UPDATE users SET liked_movies = ? WHERE user_id = ?",
            (json.dumps(liked), user_id),
        )
    elif interaction_type == "watch":
        history = user["watch_history"]
        watchlist = user.get("watchlist", [])
        if movie_id not in history:
            history.append(movie_id)
        if movie_id in watchlist:
            watchlist.remove(movie_id)
        conn.execute(
            "UPDATE users SET watch_history = ?, watchlist = ? WHERE user_id = ?",
            (json.dumps(history), json.dumps(watchlist), user_id),
        )
    elif interaction_type == "watchlist":
        watchlist = user.get("watchlist", [])
        if movie_id not in watchlist:
            watchlist.append(movie_id)
        else:
            watchlist.remove(movie_id)
        conn.execute(
            "UPDATE users SET watchlist = ? WHERE user_id = ?",
            (json.dumps(watchlist), user_id),
        )
    conn.commit()
    conn.close()


def get_all_registered_users() -> list[dict]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM users WHERE user_type = 'registered' ORDER BY created_at DESC").fetchall()
    conn.close()
    
    users = []
    for r in rows:
        d = dict(r)
        for col in ["watch_history", "liked_movies", "watchlist"]:
            if col in d and isinstance(d[col], str):
                try:
                    d[col] = json.loads(d[col])
                except Exception:
                    d[col] = []
            elif col not in d:
                d[col] = []
        users.append(d)
    return users
