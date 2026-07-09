"""
routes.py
─────────
All FastAPI route handlers. Implements every endpoint defined in TRD §4.
"""

import uuid
import logging
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query

from database import (
    get_trending,
    get_movie_by_id,
    search_movies,
    get_movies_by_genre,
    get_user,
    create_user,
    update_user_interaction,
    get_all_movie_ids,
    get_all_registered_users,
    get_movies_by_ids,
)
from models import (
    MovieSummary,
    MovieDetail,
    UserCreate,
    UserResponse,
    InteractionCreate,
    RecommendationResponse,
)
from recommender import engine

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1")


def _to_summary(movie: dict) -> MovieSummary:
    return MovieSummary(
        movie_id=movie["movie_id"],
        title=movie["title"],
        industry=movie["industry"],
        poster_path=movie.get("poster_path", ""),
        backdrop_path=movie.get("backdrop_path", ""),
        vote_average=movie.get("vote_average", 0.0),
        popularity=movie.get("popularity", 0.0),
        release_date=movie.get("release_date", ""),
        genres=movie.get("genres", []),
    )


# ── Movies ────────────────────────────────────────────────────────────────────
@router.get("/movies/trending", response_model=list[MovieSummary], tags=["Movies"])
def trending_movies(
    industry: Literal["all", "hollywood", "bollywood"] = Query("all"),
    limit: int = Query(40, ge=1, le=100),
):
    """Returns top-N movies sorted by popularity, optionally filtered by industry."""
    movies = get_trending(industry=industry, limit=limit)
    return [_to_summary(m) for m in movies]


@router.get("/movies/genre/{genre}", response_model=list[MovieSummary], tags=["Movies"])
def movies_by_genre(
    genre: str,
    industry: Literal["all", "hollywood", "bollywood"] = Query("all"),
    limit: int = Query(20, ge=1, le=50),
):
    """Returns movies matching a genre tag."""
    movies = get_movies_by_genre(genre=genre, industry=industry, limit=limit)
    return [_to_summary(m) for m in movies]


@router.get("/movies/{movie_id}", response_model=MovieDetail, tags=["Movies"])
def movie_detail(movie_id: str):
    """Returns full movie detail for the detail/modal view."""
    movie = get_movie_by_id(movie_id)
    if not movie:
        raise HTTPException(status_code=404, detail=f"Movie '{movie_id}' not found.")
    return MovieDetail(**{k: movie.get(k, "") for k in MovieDetail.model_fields}, genres=movie.get("genres", []), cast=movie.get("cast", []), keywords=movie.get("keywords", []))


@router.post("/movies/bulk", response_model=list[MovieSummary], tags=["Movies"])
def get_bulk_movies(movie_ids: list[str]):
    """Returns movie summary list for a set of movie IDs."""
    movies = get_movies_by_ids(movie_ids)
    return [_to_summary(m) for m in movies]


# ── Recommendations ────────────────────────────────────────────────────────────
@router.get("/recommend/{movie_id}", response_model=RecommendationResponse, tags=["Recommendations"])
def recommend_similar(
    movie_id: str,
    limit: int = Query(12, ge=1, le=40),
):
    """
    Content-based 'Similar to this movie' recommendations.
    Used on the movie detail/modal page.
    """
    if not engine.ready:
        # Fallback: return trending movies
        trending = get_trending(limit=limit)
        return RecommendationResponse(
            movies=[_to_summary(m) for m in trending],
            source="popularity_fallback",
        )

    rec_ids = engine.content_based(movie_id, top_k=limit)
    if not rec_ids:
        raise HTTPException(status_code=404, detail=f"Movie '{movie_id}' not in recommendation index.")

    movies = [get_movie_by_id(mid) for mid in rec_ids]
    movies = [m for m in movies if m]
    return RecommendationResponse(
        movies=[_to_summary(m) for m in movies],
        source="content_based",
    )


@router.get("/recommend/user/{user_id}", response_model=RecommendationResponse, tags=["Recommendations"])
def recommend_for_user(
    user_id: str,
    limit: int = Query(20, ge=1, le=50),
):
    """
    Hybrid personalized recommendations based on the user's liked/watched history.
    Falls back to popularity if the user has no history or models aren't ready.
    """
    user = get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail=f"User '{user_id}' not found.")

    seed_ids = list(set(user["liked_movies"] + user["watch_history"]))

    if not seed_ids or not engine.ready:
        # Cold-start fallback
        industry = user.get("preferred_industry", "all")
        trending = get_trending(industry=industry, limit=limit)
        return RecommendationResponse(
            movies=[_to_summary(m) for m in trending],
            source="popularity_fallback",
        )

    rec_ids = engine.hybrid(seed_movie_ids=seed_ids, top_k=limit)
    movies = [get_movie_by_id(mid) for mid in rec_ids]
    movies = [m for m in movies if m]

    source = "hybrid" if engine.svd_model is not None else "content_based"
    return RecommendationResponse(movies=[_to_summary(m) for m in movies], source=source)


# ── Search ─────────────────────────────────────────────────────────────────────
@router.get("/search", response_model=list[MovieSummary], tags=["Search"])
def search(
    q: str = Query(..., min_length=1),
    industry: Literal["all", "hollywood", "bollywood"] = Query("all"),
    limit: int = Query(30, ge=1, le=50),
):
    """Title / keyword search against the catalog."""
    results = search_movies(query=q, industry=industry, limit=limit)
    return [_to_summary(m) for m in results]


# ── Users ──────────────────────────────────────────────────────────────────────
@router.post("/users/register", response_model=UserResponse, tags=["Users"])
def register_user(body: UserCreate):
    """
    Registers a new user and pre-seeds their profile from the onboarding screen.
    This immediately bypasses cold start for content-based recommendations.
    """
    user_id = str(uuid.uuid4())
    user = create_user(
        user_id=user_id,
        display_name=body.display_name,
        user_type="registered",
        preferred_industry=body.preferred_industry,
        liked_movies=body.liked_movies,
    )
    return UserResponse(**user)


@router.get("/users", response_model=list[UserResponse], tags=["Users"])
def list_registered_users():
    """List all registered users."""
    users = get_all_registered_users()
    return [UserResponse(**u) for u in users]


@router.get("/users/{user_id}", response_model=UserResponse, tags=["Users"])
def get_user_profile(user_id: str):
    """Fetch user profile."""
    user = get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    return UserResponse(**user)


@router.post("/users/{user_id}/interactions", tags=["Users"])
def record_interaction(user_id: str, body: InteractionCreate):
    """
    Records a like or watch event. Updates user profile so that
    the next call to /recommend/user/{user_id} reflects the new preference.
    """
    user = get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    update_user_interaction(user_id=user_id, movie_id=body.movie_id, interaction_type=body.type)
    return {"status": "ok", "user_id": user_id, "movie_id": body.movie_id, "type": body.type}
