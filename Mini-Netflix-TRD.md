# Mini Netflix — Technical Requirements Document (TRD)

---

## 1. Purpose
This document translates the Project Draft into concrete technical specifications: data schema, model specs, API contracts, and non-functional requirements. This is the reference doc for build phase — anything ambiguous in code should resolve back to this file.

---

## 2. Data Schema

### 2.1 `movies` collection/table

| Field | Type | Source | Notes |
|---|---|---|---|
| `movie_id` | string (PK) | TMDB `id` | Primary key across the app |
| `title` | string | TMDB | |
| `original_language` | string | TMDB | `en` / `hi` — drives Hollywood/Bollywood tagging |
| `industry` | enum | derived | `"hollywood"` / `"bollywood"` — derived from `original_language` + `region` at ingestion time |
| `genres` | array\<string\> | TMDB | e.g. `["Drama", "Thriller"]` |
| `cast` | array\<string\> | TMDB credits endpoint | top 5 billed cast only, to keep TF-IDF soup lean |
| `director` | string | TMDB credits endpoint | |
| `keywords` | array\<string\> | TMDB keywords endpoint | |
| `overview` | string | TMDB | plot synopsis, used in TF-IDF soup |
| `release_date` | date | TMDB | |
| `poster_path` | string (URL) | TMDB | |
| `backdrop_path` | string (URL) | TMDB | for hero banner |
| `vote_average` | float | TMDB | |
| `popularity` | float | TMDB | used for "trending now" row |
| `content_soup` | string | derived | concatenation of genres+cast+director+keywords+overview, precomputed at ingestion for TF-IDF |

### 2.2 `ratings` (MovieLens — training only, not served live)

| Field | Type | Notes |
|---|---|---|
| `user_id` | int | MovieLens synthetic user |
| `movie_id` | int | MovieLens internal ID — **requires ID mapping to TMDB ID**, see §2.4 |
| `rating` | float | 0.5–5.0 scale |
| `timestamp` | int | unused for v1 |

### 2.3 `users` (simulated, for demo personalization)

| Field | Type | Notes |
|---|---|---|
| `user_id` | string | app-generated (UUID or guest session ID) |
| `display_name` | string | User name (or `"Guest"`) |
| `user_type` | enum | `"registered"` (has completed active profiling) / `"guest"` (non-personalized fallback until interactive) |
| `watch_history` | array\<movie_id\> | movies "watched" in this session/demo profile |
| `liked_movies` | array\<movie_id\> | thumbs-up interactions (pre-seeded during onboarding for registered users) |
| `preferred_industry` | enum | `"hollywood"` / `"bollywood"` / `"all"` — chosen in onboarding or via top toggle |

### 2.4 ID Mapping Table (critical, easy to overlook)

MovieLens uses its own internal `movieId`, separate from TMDB's `id`. MovieLens ships a `links.csv` file mapping `movieId → tmdbId`. **This mapping must be built during ingestion** — without it, the collaborative filtering model's outputs can't be joined back onto your TMDB catalog. Store as a lightweight lookup table:

```
movielens_id | tmdb_id
```

---

## 3. Model Specs

### 3.1 Content-Based Model
- **Vectorizer:** `TfidfVectorizer` (scikit-learn), fit on `content_soup` field
- **Similarity:** cosine similarity, precomputed as an N×N matrix at build time (N ≈ 3,000–5,000, so matrix is manageable in memory — no need for approximate nearest neighbors at this scale)
- **Output artifact:** serialized similarity matrix (`.npy` or `.pkl`) + movie-index lookup
- **Serving:** given `movie_id`, look up its row in the matrix, return top-K by score excluding itself

### 3.2 Collaborative Filtering Model
- **Algorithm:** SVD (via `surprise` library) — simplest to implement and explain in a viva
- **Training data:** MovieLens ratings, 80/20 train-test split
- **Hyperparameters (starting point):** `n_factors=50`, `n_epochs=20`, `lr_all=0.005`, `reg_all=0.02` — tune based on RMSE on validation split
- **Output artifact:** serialized trained model (`.pkl`)
- **Serving constraint:** only produces meaningful scores for movies present in MovieLens (i.e., mostly Hollywood + some older Bollywood). For TMDB-only movies not in MovieLens, CF score is undefined → hybrid layer falls back to content-based score only (see §3.3)

### 3.3 Hybrid Layer
```
if movie_id in movielens_mapped_ids:
    final_score = (0.5 * content_score) + (0.5 * cf_score)
else:
    final_score = content_score  # cold-start fallback
```
Expose α as a tunable constant, not hardcoded — makes it trivial to demonstrate "here's what changing the weighting does" during your viva if asked.

### 3.4 Prototyping Environment (Jupyter Notebook)
All models will be prototyped and evaluated in a Jupyter notebook (`backend/notebooks/eda_and_modeling.ipynb`) before translating into production-ready scripts. This notebook will:
1. Load, explore, and visualize the cleaned datasets.
2. Train and evaluate the models (cross-validation, hyperparameter tuning).
3. Generate evaluation graphs (e.g., error rate curves, Precision@K plots) for inclusion in the final report.

---

## 4. API Contracts

Base URL: `/api/v1`

### `GET /movies/trending`
Returns top-N movies by `popularity`, optionally filtered by `industry`.
```json
// Query params: ?industry=bollywood&limit=20
// Response
[
  { "movie_id": "27205", "title": "Inception", "poster_path": "...", "vote_average": 8.4 }
]
```

### `GET /movies/{movie_id}`
Full movie detail for the detail page.
```json
{
  "movie_id": "27205",
  "title": "Inception",
  "genres": ["Sci-Fi", "Thriller"],
  "cast": ["Leonardo DiCaprio", "..."],
  "overview": "...",
  "poster_path": "...",
  "backdrop_path": "..."
}
```

### `GET /recommend/{movie_id}`
Content-based "similar to this" — used on the detail page.
```json
// Query params: ?limit=10
// Response: array of movie objects, sorted by similarity score
```

### `GET /recommend/user/{user_id}`
Hybrid personalized recommendations based on the user's `watch_history`/`liked_movies`.
```json
// Response: array of movie objects, sorted by hybrid score
```

### `GET /search`
```json
// Query params: ?q=interstellar&industry=all
```

### `POST /users/{user_id}/interactions`
Records a like/watch event to update the simulated profile.
```json
// Body: { "movie_id": "27205", "type": "like" | "watch" }
```

### (Deferred) `POST /search/nl`
Gemini-powered natural language search (Deferred for MVP, planned for future versions).

---

## 5. Non-Functional Requirements

| Requirement | Target |
|---|---|
| API response time (recommend endpoints) | < 500ms (matrix lookups are in-memory, should be fast) |
| Frontend initial load | < 3s on average connection |
| Dataset size | 3,000–5,000 movies (keeps similarity matrix and hosting costs manageable) |
| Uptime | best-effort (this is a capstone demo, not production SLA) |
| Data refresh | batch only — no live TMDB polling required for v1 |

---

## 6. Resolved Technical Decisions

1. **Backend Framework**: **FastAPI** selected for built-in async support, automatic Swagger documentation, and ease of routing.
2. **Model Storage**: Serialized model files (`.pkl` / `.npy`) will be bundled directly with the backend deployment for simple startup loading.
3. **Database**: **SQLite** selected as the primary database to handle relational tables (movies, ratings, users, ID mappings) and simplify offline processing and local development.
4. **Frontend Stack**: **React (Vite) + Tailwind CSS + Framer Motion** selected for building the movie browsing interface.

