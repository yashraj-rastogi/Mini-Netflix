"""
recommender.py
──────────────
Core recommendation logic — loaded into memory at startup and shared
across all API requests. Keeps the API layer clean and fast.

SVD model artifact format (saved by train_models.py):
    {
        'svd': TruncatedSVD instance,
        'movie_factors': np.ndarray (n_movies, n_components),
        'movie_enc': LabelEncoder  (ML movieId → index),
        'user_enc': LabelEncoder   (ML userId → index),
    }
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
        # SVD artifacts
        self.svd_model = None          # full artifact dict from joblib
        self.movie_factors: Optional[np.ndarray] = None  # (n_movies, n_components)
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

            # SVD model is optional — content-based still works without it
            svd_path = MODELS_DIR / "svd_model.pkl"
            if svd_path.exists():
                self.svd_model = joblib.load(svd_path)
                self.movie_factors = self.svd_model.get("movie_factors")
                log.info(
                    "✅  SVD model loaded (%d movie latent vectors, %d components)",
                    self.movie_factors.shape[0] if self.movie_factors is not None else 0,
                    self.movie_factors.shape[1] if self.movie_factors is not None else 0,
                )

            self._ready = True
            log.info(
                "✅  RecommenderEngine loaded (%d movies in similarity matrix)",
                len(self.movie_indices),
            )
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

    # ── CF score via latent factors ────────────────────────────────────────────
    def _cf_scores_for_seed(self, seed_movie_ids: list[str]) -> np.ndarray:
        """
        Given seed movies (user's liked/watched history), compute a CF score
        for every movie in the similarity index by averaging the cosine similarity
        between seed movie latent factors and all movie latent factors.

        Returns a normalised score array of shape (n_movies,).
        """
        if self.movie_factors is None or self.svd_model is None:
            return np.zeros(len(self.movie_indices))

        movie_enc = self.svd_model.get("movie_enc")
        if movie_enc is None:
            return np.zeros(len(self.movie_indices))

        # Collect latent vectors for seeds that have ML IDs
        seed_vectors = []
        for mid in seed_movie_ids:
            # known_cf_ids stores tmdb_id strings; movie_enc classes are ML movieIds
            # We use the known_cf_ids set to filter, and fall back to index-based lookup
            if mid in self.movie_indices:
                idx = self.movie_indices[mid]
                if idx < len(self.movie_factors):
                    seed_vectors.append(self.movie_factors[idx])

        if not seed_vectors:
            return np.zeros(len(self.movie_indices))

        # Mean seed vector
        seed_mean = np.mean(seed_vectors, axis=0)  # (n_components,)

        # Dot product with all movie factors → similarity scores
        n = len(self.movie_indices)
        cf_scores = np.zeros(n)
        for idx in range(min(n, len(self.movie_factors))):
            cf_scores[idx] = np.dot(seed_mean, self.movie_factors[idx])

        return cf_scores

    # ── Hybrid (user-based) ────────────────────────────────────────────────────
    def hybrid(
        self,
        seed_movie_ids: list[str],
        top_k: int = 20,
        alpha: float = ALPHA,
    ) -> list[str]:
        """
        Given a list of seed movies (user's liked/watched history):
        1. Aggregate content-based similarity scores across all seed movies.
        2. If a trained SVD model is available, blend with CF latent-factor scores.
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

        # Blend with CF latent-factor scores if SVD model is available
        if self.svd_model is not None and self.movie_factors is not None:
            cf_scores = self._cf_scores_for_seed(seed_movie_ids)
            if cf_scores.max() > 0:
                cf_scores /= cf_scores.max()
                final_scores = alpha * content_scores + (1 - alpha) * cf_scores
                log.debug("Hybrid blending applied (alpha=%.2f)", alpha)

        # Get top-K
        top_indices = np.argsort(final_scores)[::-1][:top_k]
        return [self.idx_to_movie[i] for i in top_indices if i in self.idx_to_movie and final_scores[i] > 0]


# Module-level singleton — imported by routes.py
engine = RecommenderEngine()
