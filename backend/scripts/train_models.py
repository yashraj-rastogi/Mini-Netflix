"""
train_models.py
────────────────
Trains both ML models:

1. Content-Based Model
   - TF-IDF vectorizer fit on `content_soup` column
   - Precomputes N×N cosine similarity matrix
   - Saves: models/tfidf_matrix.npz, models/cosine_sim.npy, models/movie_indices.json

2. Collaborative Filtering Model (SVD)
   - Trains on MovieLens ratings data
   - Saves: models/svd_model.pkl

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
"""

import json
import logging
import sqlite3
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from scipy.sparse import save_npz
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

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


# ── 2. Collaborative Filtering Model (SVD) ────────────────────────────────────
def train_cf_model() -> None:
    log.info("─── Training Collaborative Filtering Model (SVD) ───")

    try:
        from surprise import SVD, Dataset, Reader
        from surprise.model_selection import cross_validate
    except ImportError:
        log.error("scikit-surprise not installed. Run: pip install scikit-surprise")
        return

    conn = sqlite3.connect(DB_PATH)
    try:
        ratings_df = pd.read_sql("SELECT userId, movieId, rating FROM ratings", conn)
    except Exception:
        log.error("ratings table not found. Run build_id_mapping.py first.")
        conn.close()
        return
    conn.close()

    if ratings_df.empty:
        log.error("ratings table is empty.")
        return

    log.info("Training SVD on %d ratings…", len(ratings_df))

    reader = Reader(rating_scale=(0.5, 5.0))
    data = Dataset.load_from_df(ratings_df[["userId", "movieId", "rating"]], reader)

    model = SVD(
        n_factors=100,
        n_epochs=20,
        lr_all=0.005,
        reg_all=0.02,
        random_state=42,
        verbose=False,
    )

    # Cross-validate to get a reported RMSE
    log.info("Running 5-fold cross-validation…")
    cv_results = cross_validate(model, data, measures=["RMSE", "MAE"], cv=5, verbose=False)
    mean_rmse = cv_results["test_rmse"].mean()
    mean_mae = cv_results["test_mae"].mean()
    log.info("CV Results  →  RMSE: %.4f  |  MAE: %.4f", mean_rmse, mean_mae)

    # Train on full dataset
    log.info("Training on full dataset…")
    trainset = data.build_full_trainset()
    model.fit(trainset)

    joblib.dump(model, MODELS_DIR / "svd_model.pkl")
    log.info("✅  SVD model saved to models/svd_model.pkl")

    # Save the set of known MovieLens movie IDs for hybrid layer
    known_ml_ids = set(ratings_df["movieId"].unique())

    # Join with id_mapping to get known TMDB IDs
    conn2 = sqlite3.connect(DB_PATH)
    try:
        mapping = pd.read_sql("SELECT movielens_id, tmdb_id FROM id_mapping", conn2)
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
