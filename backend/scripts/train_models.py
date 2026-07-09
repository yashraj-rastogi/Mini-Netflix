"""
train_models.py
────────────────
Trains both ML models:

1. Content-Based Model
   - TF-IDF vectorizer fit on `content_soup` column
   - Precomputes N×N cosine similarity matrix
   - Saves: models/tfidf_matrix.npz, models/cosine_sim.npy, models/movie_indices.json

2. Collaborative Filtering Model (TruncatedSVD via sklearn)
   - Builds a user-item matrix from the ratings table
   - Decomposes with TruncatedSVD (latent factor model, similar to SVD++ in spirit)
   - Saves: models/svd_model.pkl, models/known_cf_ids.json

Run AFTER:
    python scripts/clean_merge.py
    python scripts/build_id_mapping.py

Run:
    python scripts/train_models.py

Outputs:
    models/tfidf_vectorizer.pkl
    models/cosine_sim.npy
    models/movie_indices.json
    models/svd_model.pkl
    models/known_cf_ids.json
"""

import json
import logging
import sqlite3
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from scipy.sparse import save_npz, csr_matrix
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import LabelEncoder

log = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%H:%M:%S",
)

# ── Paths ────────────────────────────────────────────────────────────────────
DATA_DIR = Path(__file__).parent.parent / "data"
DB_PATH = DATA_DIR / "netflix.db"
MODELS_DIR = Path(__file__).parent.parent / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)


# ── 1. Content-Based Model ────────────────────────────────────────────────────
def train_content_model() -> None:
    log.info("─── Training Content-Based Model ───")

    conn = sqlite3.connect(DB_PATH)
    df = pd.read_sql("SELECT movie_id, title, content_soup FROM movies", conn)
    conn.close()

    if df.empty:
        log.error("movies table is empty. Run clean_merge.py first.")
        return

    log.info("Fitting TF-IDF on %d movies…", len(df))
    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2),
        max_features=15_000,
        sublinear_tf=True,
    )
    tfidf_matrix = vectorizer.fit_transform(df["content_soup"].fillna(""))
    log.info("TF-IDF matrix shape: %s", tfidf_matrix.shape)

    # Precompute cosine similarity — shape: (N, N)
    log.info("Computing cosine similarity matrix…")
    cosine_sim = cosine_similarity(tfidf_matrix, tfidf_matrix)
    log.info("Cosine similarity matrix shape: %s", cosine_sim.shape)

    # movie_id → row index mapping (for fast lookups)
    movie_indices = {movie_id: idx for idx, movie_id in enumerate(df["movie_id"])}

    # Save artifacts
    joblib.dump(vectorizer, MODELS_DIR / "tfidf_vectorizer.pkl")
    np.save(MODELS_DIR / "cosine_sim.npy", cosine_sim)
    with open(MODELS_DIR / "movie_indices.json", "w") as f:
        json.dump(movie_indices, f)
    # Save sparse TF-IDF matrix too (useful for future nearest-neighbor upgrades)
    save_npz(MODELS_DIR / "tfidf_matrix.npz", tfidf_matrix)

    log.info("✅  Content model saved to models/")


# ── 2. Collaborative Filtering Model (TruncatedSVD) ──────────────────────────
def train_cf_model() -> None:
    """
    Uses sklearn's TruncatedSVD on a user-item rating matrix.
    Produces latent factor vectors for each movie that can be used
    to estimate ratings for unseen (user, movie) pairs.

    The saved artifact is a dict with:
        - 'movie_factors': np.ndarray of shape (n_movies, n_components)
        - 'movie_id_encoder': LabelEncoder mapping movie_id → index
    """
    log.info("─── Training Collaborative Filtering Model (TruncatedSVD) ───")

    conn = sqlite3.connect(DB_PATH)
    try:
        ratings_df = pd.read_sql("SELECT userId, movieId, rating FROM ratings", conn)
    except Exception:
        log.warning("ratings table not found. Skipping CF model.")
        conn.close()
        return
    conn.close()

    if ratings_df.empty:
        log.warning("ratings table is empty. Skipping CF model.")
        return

    log.info("Building user-item matrix from %d ratings…", len(ratings_df))

    # Encode user/movie IDs to integer indices
    user_enc = LabelEncoder()
    movie_enc = LabelEncoder()
    ratings_df["user_idx"] = user_enc.fit_transform(ratings_df["userId"])
    ratings_df["movie_idx"] = movie_enc.fit_transform(ratings_df["movieId"])

    n_users = ratings_df["user_idx"].max() + 1
    n_movies = ratings_df["movie_idx"].max() + 1

    # Build sparse user-item matrix (users as rows, movies as columns)
    user_item = csr_matrix(
        (ratings_df["rating"].values, (ratings_df["user_idx"].values, ratings_df["movie_idx"].values)),
        shape=(n_users, n_movies),
    )
    log.info("User-item matrix: %d users × %d movies", n_users, n_movies)

    # TruncatedSVD — equivalent to latent factor decomposition
    n_components = min(100, n_movies - 1)
    svd = TruncatedSVD(n_components=n_components, random_state=42)
    movie_factors = svd.fit_transform(user_item.T)  # shape: (n_movies, n_components)
    explained = svd.explained_variance_ratio_.sum()
    log.info("TruncatedSVD: %d components explain %.1f%% variance", n_components, explained * 100)

    # Save model artifact
    artifact = {
        "svd": svd,
        "movie_factors": movie_factors,
        "movie_enc": movie_enc,    # maps ML movieId → index
        "user_enc": user_enc,
    }
    joblib.dump(artifact, MODELS_DIR / "svd_model.pkl")
    log.info("✅  SVD model saved to models/svd_model.pkl")

    # Save the set of known ML movie IDs (as strings) for the hybrid layer
    # Join with id_mapping to get known TMDB IDs
    conn2 = sqlite3.connect(DB_PATH)
    try:
        mapping = pd.read_sql("SELECT movielens_id, tmdb_id FROM id_mapping", conn2)
        known_ml_ids = set(ratings_df["movieId"].unique())
        known_tmdb_ids = set(
            mapping[mapping["movielens_id"].isin(known_ml_ids)]["tmdb_id"].astype(str).tolist()
        )
    except Exception:
        known_tmdb_ids = set()
    conn2.close()

    with open(MODELS_DIR / "known_cf_ids.json", "w") as f:
        json.dump(list(known_tmdb_ids), f)
    log.info("Saved %d known CF TMDB IDs", len(known_tmdb_ids))


# ── Main ─────────────────────────────────────────────────────────────────────
def main():
    if not DB_PATH.exists():
        log.error("Database not found at %s. Run clean_merge.py first.", DB_PATH)
        return

    train_content_model()
    train_cf_model()
    log.info("🎉  All models trained. You can now start the FastAPI server.")


if __name__ == "__main__":
    main()
