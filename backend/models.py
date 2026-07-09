"""
models.py
─────────
Pydantic schemas for request/response validation.
"""

from typing import Literal
from pydantic import BaseModel, Field


# ── Movie ─────────────────────────────────────────────────────────────────────
class MovieSummary(BaseModel):
    movie_id: str
    title: str
    industry: str
    poster_path: str
    backdrop_path: str
    vote_average: float
    popularity: float
    release_date: str
    genres: list[str]


class MovieDetail(MovieSummary):
    original_language: str
    cast: list[str]
    director: str
    keywords: list[str]
    overview: str


# ── User ──────────────────────────────────────────────────────────────────────
class UserCreate(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=80)
    preferred_industry: Literal["hollywood", "bollywood", "all"] = "all"
    liked_movies: list[str] = Field(default_factory=list, max_length=10)


class UserResponse(BaseModel):
    user_id: str
    display_name: str
    user_type: str
    preferred_industry: str
    watch_history: list[str]
    liked_movies: list[str]
    watchlist: list[str] = Field(default_factory=list)


# ── Interactions ──────────────────────────────────────────────────────────────
class InteractionCreate(BaseModel):
    movie_id: str
    type: Literal["like", "watch", "watchlist"]


# ── Recommendations ───────────────────────────────────────────────────────────
class RecommendationResponse(BaseModel):
    movies: list[MovieSummary]
    source: str  # "content_based" | "hybrid" | "popularity_fallback"
