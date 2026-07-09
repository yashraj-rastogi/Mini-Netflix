"""
evaluate.py
───────────
Offline evaluation of both recommendation models.
Generates a comparison table: Content-Based vs. CF vs. Hybrid.

Metrics computed:
  - RMSE / MAE  (CF model, on held-out MovieLens test split)
  - Precision@K, Recall@K  (content-based model, K=10)
  - Catalog Coverage  (% of catalog that gets recommended)

Run:
    python scripts/evaluate.py

Outputs:
    Terminal: metrics comparison table
    models/evaluation_results.json
"""

import json
import logging
import random
import sqlite3
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import LabelEncoder
from scipy.sparse import csr_matrix

log = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%H:%M:%S",
)

DATA_DIR = Path(__file__).parent.parent / "data"
MODELS_DIR = Path(__file__).parent.parent / "models"
DB_PATH = DATA_DIR / "netflix.db"
K = 10


# ── Load artifacts ────────────────────────────────────────────────────────────
def load_artifacts():
    cosine_sim = np.load(MODELS_DIR / "cosine_sim.npy")
    with open(MODELS_DIR / "movie_indices.json") as f:
        movie_indices = json.load(f)
    with open(MODELS_DIR / "known_cf_ids.json") as f:
        known_cf_ids = set(json.load(f))
    svd_artifact = joblib.load(MODELS_DIR / "svd_model.pkl")
    return cosine_sim, movie_indices, known_cf_ids, svd_artifact


# ── CF RMSE/MAE on held-out set (sklearn TruncatedSVD) ───────────────────────
def evaluate_cf_rmse() -> dict:
    """
    Evaluates the TruncatedSVD collaborative filtering model.

    Approach:
      1. Load ratings from SQLite.
      2. 80/20 train/test split (random rows).
      3. Reconstruct the training user-item matrix.
      4. Derive user latent factors: U = train_mat @ V
         where V = svd.components_.T  (shape: n_movies × n_components).
      5. Predict rating for each test (user, movie) pair as:
            rating = dot(user_factor, movie_factor) + RATING_MEAN
      6. Clip to [0.5, 5.0] and compute RMSE & MAE.
    """
    conn = sqlite3.connect(DB_PATH)
    try:
        ratings_df = pd.read_sql("SELECT userId, movieId, rating FROM ratings", conn)
    except Exception:
        log.warning("ratings table not found. Skipping CF RMSE evaluation.")
        return {}
    finally:
        conn.close()

    if ratings_df.empty:
        log.warning("ratings table is empty. Skipping CF RMSE evaluation.")
        return {}

    svd_path = MODELS_DIR / "svd_model.pkl"
    if not svd_path.exists():
        log.warning("svd_model.pkl not found. Skipping CF RMSE evaluation.")
        return {}

    artifact = joblib.load(svd_path)
    svd = artifact.get("svd")
    movie_enc: LabelEncoder = artifact.get("movie_enc")
    user_enc: LabelEncoder = artifact.get("user_enc")

    if svd is None or movie_enc is None or user_enc is None:
        log.warning("SVD artifact missing required keys. Skipping CF RMSE evaluation.")
        return {}

    # Filter to only users/movies seen during training (known encoder classes)
    known_users = set(user_enc.classes_)
    known_movies = set(movie_enc.classes_)
    ratings_df = ratings_df[
        ratings_df["userId"].isin(known_users) & ratings_df["movieId"].isin(known_movies)
    ].copy()

    if len(ratings_df) < 100:
        log.warning("Too few overlapping ratings (%d) for evaluation. Skipping.", len(ratings_df))
        return {}

    # 80/20 random split
    test_df = ratings_df.sample(frac=0.2, random_state=42)
    train_df = ratings_df.drop(test_df.index)

    # Encode to integer indices
    train_df = train_df.copy()
    test_df = test_df.copy()
    train_df["user_idx"] = user_enc.transform(train_df["userId"])
    train_df["movie_idx"] = movie_enc.transform(train_df["movieId"])
    test_df["user_idx"] = user_enc.transform(test_df["userId"])
    test_df["movie_idx"] = movie_enc.transform(test_df["movieId"])

    n_users = len(user_enc.classes_)
    n_movies = len(movie_enc.classes_)

    # Build sparse training user-item matrix
    train_mat = csr_matrix(
        (train_df["rating"].values.astype(float),
         (train_df["user_idx"].values, train_df["movie_idx"].values)),
        shape=(n_users, n_movies),
    )

    # V: movie latent factors  (n_movies × n_components)
    V = svd.components_.T          # shape: (n_movies, n_components)
    # U: derive user latent factors from training interactions
    user_factors = train_mat.dot(V)  # shape: (n_users, n_components)

    # Bias: shift predictions around the mean rating
    RATING_MEAN = float(train_df["rating"].mean())

    # Predict ratings for test pairs
    u_idx = test_df["user_idx"].values
    m_idx = test_df["movie_idx"].values
    predicted = np.einsum("ij,ij->i", user_factors[u_idx], V[m_idx]) + RATING_MEAN
    predicted = np.clip(predicted, 0.5, 5.0)

    actual = test_df["rating"].values.astype(float)
    rmse = float(np.sqrt(np.mean((predicted - actual) ** 2)))
    mae = float(np.mean(np.abs(predicted - actual)))
    log.info(
        "CF RMSE: %.4f  |  MAE: %.4f  (test set: %d ratings)",
        rmse, mae, len(test_df),
    )
    return {"RMSE": round(rmse, 4), "MAE": round(mae, 4)}


# ── Precision@K & Recall@K ────────────────────────────────────────────────────
def precision_recall_at_k(cosine_sim, movie_indices, num_samples: int = 200) -> dict:
    """
    Simulates evaluation using a leave-one-out strategy on MovieLens ratings.
    For each sampled user, treat their highest-rated movie as the 'held out' item.
    Check if it appears in recommendations for their second-highest-rated movie.
    """
    conn = sqlite3.connect(DB_PATH)
    try:
        ratings_df = pd.read_sql("SELECT userId, movieId, rating FROM ratings", conn)
        mapping = pd.read_sql("SELECT movielens_id, tmdb_id FROM id_mapping", conn)
    except Exception:
        conn.close()
        return {}
    conn.close()

    ml_to_tmdb = dict(zip(mapping["movielens_id"].astype(str), mapping["tmdb_id"].astype(str)))
    idx_to_movie = {v: k for k, v in movie_indices.items()}

    user_groups = ratings_df.groupby("userId")
    users = [uid for uid, grp in user_groups if len(grp) >= 5]
    sampled_users = random.sample(users, min(num_samples, len(users)))

    precisions, recalls = [], []

    for uid in sampled_users:
        user_ratings = user_groups.get_group(uid).sort_values("rating", ascending=False)
        top_movies = user_ratings.head(5)["movieId"].tolist()

        # Map to TMDB IDs
        tmdb_ids = [ml_to_tmdb.get(str(mid)) for mid in top_movies if ml_to_tmdb.get(str(mid))]
        if len(tmdb_ids) < 2:
            continue

        seed_id = tmdb_ids[0]         # movie to base recommendations on
        held_out = set(tmdb_ids[1:])  # ground truth

        if seed_id not in movie_indices:
            continue

        idx = movie_indices[seed_id]
        sim_scores = list(enumerate(cosine_sim[idx]))
        sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)[1:K + 1]
        recommended = {idx_to_movie[i] for i, _ in sim_scores if i in idx_to_movie}

        hits = recommended & held_out
        precisions.append(len(hits) / K)
        recalls.append(len(hits) / len(held_out) if held_out else 0)

    return {
        "Precision@10": round(np.mean(precisions), 4) if precisions else 0,
        "Recall@10": round(np.mean(recalls), 4) if recalls else 0,
    }


# ── Catalog Coverage ──────────────────────────────────────────────────────────
def catalog_coverage(cosine_sim, movie_indices, sample_size: int = 500) -> dict:
    all_ids = list(movie_indices.keys())
    sampled = random.sample(all_ids, min(sample_size, len(all_ids)))
    idx_to_movie = {v: k for k, v in movie_indices.items()}

    recommended_set = set()
    for mid in sampled:
        idx = movie_indices[mid]
        sim_scores = list(enumerate(cosine_sim[idx]))
        top = sorted(sim_scores, key=lambda x: x[1], reverse=True)[1:K + 1]
        for i, _ in top:
            if i in idx_to_movie:
                recommended_set.add(idx_to_movie[i])

    coverage = len(recommended_set) / len(all_ids) if all_ids else 0
    return {"Catalog Coverage": round(coverage, 4)}


# ── Main ─────────────────────────────────────────────────────────────────────
def main():
    if not (MODELS_DIR / "cosine_sim.npy").exists():
        log.error("Models not found. Run train_models.py first.")
        return

    log.info("Loading artifacts…")
    cosine_sim, movie_indices, known_cf_ids, svd_artifact = load_artifacts()

    results = {}

    log.info("Evaluating CF model (RMSE/MAE)…")
    cf_metrics = evaluate_cf_rmse()
    results.update(cf_metrics)

    log.info("Evaluating Precision@K / Recall@K…")
    pk_metrics = precision_recall_at_k(cosine_sim, movie_indices)
    results.update(pk_metrics)

    log.info("Computing catalog coverage…")
    cov_metrics = catalog_coverage(cosine_sim, movie_indices)
    results.update(cov_metrics)

    # Print comparison table
    print("\n" + "=" * 55)
    print("  MINI NETFLIX — MODEL EVALUATION RESULTS")
    print("=" * 55)
    for metric, value in results.items():
        print(f"  {metric:<30}  {value}")
    print("=" * 55 + "\n")

    # Save
    with open(MODELS_DIR / "evaluation_results.json", "w") as f:
        json.dump(results, f, indent=2)
    log.info("Results saved to models/evaluation_results.json")


if __name__ == "__main__":
    main()
