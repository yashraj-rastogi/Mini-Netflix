"""
recommender.py
──────────────
Core recommendation logic — loaded into memory at startup and shared
across all API requests. Keeps the API layer clean and fast.
"""

import json
import logging
from pathlib import Path
from typing import Optional

import joblib
import numpy as np

log = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).parent / "models"
ALPHA = 0.5   # hybrid weight: α × content + (1-α) × CF


class RecommenderEngine:
    """
    Singleton-style class loaded once at FastAPI startup.
    Exposes content_based(), collaborative(), and hybrid() methods.
    """

    def __init__(self):
        self.cosine_sim: Optional[np.ndarray] = None
        self.movie_indices: dict = {}
        self.idx_to_movie: dict = {}
        self.known_cf_ids: set = set()
        self.svd_model = None
        self.ml_id_to_tmdb: dict = {}
        self._ready = False

    def load(self) -> bool:
        """Load all model artifacts. Returns True if successful."""
        try:
            self.cosine_sim = np.load(MODELS_DIR / "cosine_sim.npy")
            with open(MODELS_DIR / "movie_indices.json") as f:
                self.movie_indices = json.load(f)
            self.idx_to_movie = {v: k for k, v in self.movie_indices.items()}
            with open(MODELS_DIR / "known_cf_ids.json") as f:
                self.known_cf_ids = set(json.load(f))
            self.svd_model = joblib.load(MODELS_DIR / "svd_model.pkl")
            self._ready = True
            log.info("✅  RecommenderEngine loaded (%d movies in similarity matrix)", len(self.movie_indices))
            return True
        except FileNotFoundError as e:
            log.warning(
                "Model artifacts not found (%s). "
                "Run the ingestion + training pipeline first. "
                "Popularity-based fallback will be used.",
                e,
            )
            self._ready = False
            return False

    @property
    def ready(self) -> bool:
        return self._ready

    # ── Content-Based ──────────────────────────────────────────────────────────
    def content_based(self, movie_id: str, top_k: int = 20) -> list[str]:
        """Returns list of movie_ids similar to `movie_id`, sorted by cosine similarity."""
        if not self._ready or movie_id not in self.movie_indices:
            return []
        idx = self.movie_indices[movie_id]
        sim_scores = list(enumerate(self.cosine_sim[idx]))
        sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)[1:top_k + 1]
        return [self.idx_to_movie[i] for i, _ in sim_scores if i in self.idx_to_movie]

    # ── Hybrid (user-based) ────────────────────────────────────────────────────
    def hybrid(
        self,
        seed_movie_ids: list[str],
        ml_user_id: Optional[int] = None,
        top_k: int = 20,
        alpha: float = ALPHA,
    ) -> list[str]:
        """
        Given a list of seed movies (user's liked/watched history):
        1. Aggregate content-based similarity scores across all seed movies.
        2. If a trained SVD model is available and the user has a MovieLens ID,
           blend with CF scores (weighted by alpha).
        3. Fall back to pure content-based if no CF signal.

        Returns sorted list of recommended movie_ids.
        """
        if not self._ready or not seed_movie_ids:
            return []

        n = len(self.movie_indices)
        content_scores = np.zeros(n)

        for mid in seed_movie_ids:
            if mid in self.movie_indices:
                idx = self.movie_indices[mid]
                content_scores += self.cosine_sim[idx]

        # Normalise
        if content_scores.max() > 0:
            content_scores /= content_scores.max()

        # Exclude seed movies from results
        seed_indices = {self.movie_indices[mid] for mid in seed_movie_ids if mid in self.movie_indices}
        for i in seed_indices:
            content_scores[i] = -1.0

        final_scores = content_scores.copy()

        # Blend with CF if possible
        if ml_user_id is not None and self.svd_model is not None:
            cf_scores = np.zeros(n)
            for idx, movie_id in self.idx_to_movie.items():
                if movie_id in self.known_cf_ids:
                    try:
                        # SVD predict needs a MovieLens movie ID — we stored tmdb_id in known_cf_ids
                        # so we use a proxy: the SVD model's internal iid = tmdb_id string
                        pred = self.svd_model.predict(str(ml_user_id), movie_id)
                        cf_scores[idx] = pred.est / 5.0  # normalise to [0,1]
                    except Exception:
                        pass

            if cf_scores.max() > 0:
                cf_scores /= cf_scores.max()
                final_scores = alpha * content_scores + (1 - alpha) * cf_scores
                log.debug("Hybrid blending applied (alpha=%.2f)", alpha)

        # Get top-K
        top_indices = np.argsort(final_scores)[::-1][:top_k]
        return [self.idx_to_movie[i] for i in top_indices if i in self.idx_to_movie and final_scores[i] > 0]


# Module-level singleton — imported by routes.py
engine = RecommenderEngine()
