# Mini Netflix — System Architecture Document

---

## 1. High-Level Architecture

```
                        ┌────────────────────────────┐
                        │   External Data Sources      │
                        │   TMDB API  |  MovieLens CSV │
                        └──────────────┬─────────────┘
                                       │  (one-time / batch ingestion)
                        ┌──────────────▼─────────────┐
                        │      Ingestion Pipeline       │
                        │  Python scripts:               │
                        │  - fetch_tmdb.py                │
                        │  - clean_merge.py                │
                        │  - build_id_mapping.py             │
                        └──────────────┬─────────────┘
                                       │
                        ┌──────────────▼─────────────┐
                        │        Data Store             │
                        │   movies | ratings | users     │
                        │   (SQLite Relational DB)      │
                        └──────────────┬─────────────┘
                                       │
                        ┌──────────────▼─────────────┐
                        │       ML Training Layer        │
                        │  - content_model.py (TF-IDF)     │
                        │  - cf_model.py (SVD)               │
                        │  → serialized artifacts (.pkl/.npy)│
                        └──────────────┬─────────────┘
                                       │  (loaded at API startup)
                        ┌──────────────▼─────────────┐
                        │        Backend API             │
                        │        (FastAPI)                │
                        │  /movies  /recommend  /search   │
                        │  /users/{id}/interactions        │
                        └──────────────┬─────────────┘
                                       │  REST/JSON over HTTPS
                        ┌──────────────▼─────────────┐
                        │        Frontend (React)        │
                        │   Hero | Carousels | Search UI  │
                        │   Detail Page | Industry Toggle │
                        └────────────────────────────┘
```

---

## 2. Component Breakdown

### 2.1 Ingestion Pipeline (offline, run once / re-run on refresh)
- **`fetch_tmdb.py`** — pulls movies by language/region filters, paginated, respects TMDB rate limits, caches raw JSON responses locally so re-runs don't re-hit the API unnecessarily.
- **`clean_merge.py`** — normalizes fields, builds the `content_soup` string per movie, drops movies with insufficient metadata (e.g., no genres/overview).
- **`build_id_mapping.py`** — joins MovieLens `links.csv` against the TMDB catalog to produce the `movielens_id ↔ tmdb_id` lookup table described in the TRD.

This layer runs **outside** the live API — it's a one-time batch job (rerun manually if you want to refresh the catalog), not something the API triggers on request.

### 2.2 ML Training Layer (offline, run once per model iteration)
- Trains content-based similarity matrix and the SVD collaborative filtering model.
- Outputs are **serialized artifacts**, not live services — this keeps the API layer simple (just loads files at startup, no training-on-request).
- Re-run this layer whenever the underlying dataset changes meaningfully.

### 2.3 Backend API (live service)
- Loads serialized models into memory at startup.
- Stateless request handling — all "state" (user profiles, watch history) lives in the data store, not in-process.
- Owns the hybrid-scoring logic (combining content + CF scores per the TRD formula).

### 2.4 Frontend (live service)
- Talks to the backend exclusively via the REST API — no direct DB access from the frontend.
- Owns all UI state (carousel scroll position, hover states, toggle selection) client-side.
- Calls `/users/{id}/interactions` on like/watch events to keep the simulated profile updated, which feeds back into future `/recommend/user/{id}` calls — this is what makes the demo feel "alive" rather than static.

---

## 3. Data Flow — Key Scenarios

### Scenario A: User browses homepage
1. Frontend calls `/movies/trending?industry=all`
2. Backend queries data store sorted by `popularity`
3. Frontend renders carousels grouped by genre (client-side grouping of the same response, or separate calls per genre — decide based on how many genres you want to show)

### Scenario B: User clicks a movie
1. Frontend calls `/movies/{movie_id}` for detail page
2. Frontend calls `/recommend/{movie_id}` in parallel for the "similar movies" row
3. Backend looks up the precomputed similarity matrix row, returns top-K

### Scenario C: User likes a movie
1. Frontend calls `POST /users/{id}/interactions`
2. Backend updates `liked_movies` in the data store
3. Next call to `/recommend/user/{id}` reflects the updated preference (hybrid score recalculated using the user's updated watch/like set)

---

## 4. Deployment View

| Component | Hosting | Notes |
|---|---|---|
| Frontend (React) | Vercel / Netlify | Built using Vite, simple static hosting |
| Backend API (FastAPI) | Render or Railway | free tier sufficient for demo traffic |
| Data store | SQLite | Local SQLite database file stored with the backend |
| Model artifacts | bundled with backend deployment | no separate model-serving infra needed at this scale |

---

## 5. Why This Architecture (design rationale)

- **Batch ML, live API** — training is expensive and doesn't need to happen per-request; this keeps API latency low and the system simple to reason about, which matters both for reliability and for explaining the system clearly in a viva.
- **Stateless API + DB-backed state** — means the API layer itself is trivial to redeploy/restart without losing user state, and it's the pattern real recommendation systems use at small-to-mid scale.
- **Single data source for both industries (TMDB)** — avoids the complexity of reconciling two differently-shaped datasets; the only place Hollywood/Bollywood are genuinely separate systems is the MovieLens-only collaborative filtering signal, which is explicitly scoped as training-only in the TRD.
