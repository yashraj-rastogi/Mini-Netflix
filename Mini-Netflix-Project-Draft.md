# Mini Netflix — AI-Powered Movie Recommendation System
### Capstone Project Draft | AIML Training Program

**Author:** Yashraj
**Institution:** SRMCEM, Lucknow

---

## 1. Project Overview

Mini Netflix is a movie recommendation system that mimics the core discovery experience of Netflix — a browsable, personalized catalog with intelligent suggestions — built on a mixed Hollywood + Bollywood movie dataset. The project is designed to demonstrate applied machine learning (content-based and collaborative filtering) wrapped in a production-quality, cinematic frontend.

The dual-industry catalog is a deliberate design choice: most existing student recommendation-system projects use Hollywood-only datasets (MovieLens), which makes them feel disconnected from an Indian audience. Mini Netflix instead builds a **culturally relevant, mixed catalog**, making the demo immediately relatable to evaluators and peers alike.

---

## 2. Problem Statement

Users are overwhelmed by the sheer volume of content available on streaming platforms and struggle to discover movies aligned with their taste — especially across two different film industries with different genre conventions, star systems, and audience expectations. A recommendation engine that understands both content similarity (genre, cast, plot) and behavioral patterns (what similar users liked) can meaningfully reduce this choice overload.

---

## 3. Objectives

- Build a working end-to-end recommendation system spanning data collection → model → API → UI.
- Implement and compare **two ML techniques**: content-based filtering and collaborative filtering, then merge them into a hybrid recommender.
- Curate a mixed Hollywood + Bollywood dataset that represents a realistic streaming catalog.
- Deliver a polished, Netflix-style UI (not just a Jupyter notebook demo) to showcase full-stack capability alongside the ML work.
- Evaluate the model with proper offline metrics rather than relying on eyeballing results.

---

## 4. Scope

**In scope:**
- Content-based filtering using movie metadata (genre, cast, director, keywords, overview)
- Collaborative filtering trained on rating data (matrix factorization)
- Hybrid recommendation logic combining both
- Netflix-style browsing UI: hero banner, genre carousels, hover-preview cards, search, Hollywood/Bollywood toggle
- A lightweight backend API serving recommendations to the frontend
- Basic user profile simulation (no real auth system needed unless you want it)

**Out of scope (for v1):**
- Real payment/subscription systems
- Video streaming/playback of actual movie content (poster + trailer link only, for licensing reasons)
- Real-time online learning (model will be retrained in batch, not live)

---

## 5. Target Users

Primary demo audience: your AIML training evaluators and classmates — a majority Bollywood-watching audience, which is why the dataset composition matters for how relatable and "alive" the demo feels during presentation.

---

## 6. Dataset Strategy

| Source | Purpose | Why |
|---|---|---|
| **TMDB API** (`themoviedb.org`) | Movie metadata: title, genres, cast, director, overview, keywords, posters, release date | Filter by `original_language=hi` + `region=IN` for Bollywood, `original_language=en` for Hollywood — single clean schema for both industries |
| **MovieLens (ml-latest-small or ml-25m)** | User–item rating matrix, used to train and demonstrate the collaborative filtering model | Only reliable public source of real anonymized user rating behavior at scale |
| **(Optional) Kaggle "IMDb India Movies" dataset** | Supplementary Bollywood metadata (ratings, votes) for movies TMDB metadata might be thin on | Backfill/enrichment if TMDB Bollywood entries feel sparse |

**Approach:** Pull ~3,000–5,000 movies from TMDB (roughly 60% Hollywood / 40% Bollywood split, adjustable), and use MovieLens purely as the training ground for the collaborative filtering *technique* — the CF model's learned latent patterns (genre affinity, rating behavior clusters) generalize onto your TMDB catalog even where exact ratings aren't available. This is standard practice for cold-start catalogs and is worth explicitly calling out in your report as a design decision — evaluators like seeing that you understood the limitation rather than accidentally hit it.

---

## 7. Recommendation Approach — Hybrid Model

### 7.1 Content-Based Filtering
- **Technique:** TF-IDF vectorization on a combined "soup" of genre + cast + director + keywords + overview, then cosine similarity between movies.
- **Strength:** Works for every movie, including new/Bollywood entries with no rating history. Fully solves cold start for the catalog.
- **Output:** "Because you watched X, here's Y" — similar-movie recommendations.

### 7.2 Collaborative Filtering
- **Technique:** Matrix Factorization (SVD via the `surprise` library, or `implicit` for faster ALS) trained on MovieLens ratings.
- **Strength:** Captures taste patterns that pure metadata similarity misses (e.g., people who like slow-burn thrillers also like specific character-driven dramas, even across genres).
- **Output:** "Users like you also enjoyed…" — personalized, behavior-driven recommendations.

### 7.3 Hybrid Layer
Combine both with a weighted score:

```
final_score = (α × content_similarity_score) + ((1 − α) × collaborative_score)
```

- Default α ≈ 0.5, tune based on evaluation results.
- For genuinely new/cold-start movies (no CF signal), fall back to pure content-based score.
- This weighted-hybrid approach is simple to implement, easy to explain in a viva/presentation, and still demonstrates real ML depth.

### 7.4 (Deferred) LLM-Assisted Discovery
Given your comfort with the Gemini API, an optional but high-impact add-on for a future version is a natural-language search bar — *"suggest something like Interstellar but more emotional"* — where Gemini parses intent/mood into structured filters (genre, tone, era) that get passed into the hybrid recommender. For the initial MVP, we will stick to keyword/title-based search and defer this.

### 7.5 Cold-Start Mitigation
To handle new users who have no prior watch history or rating profile on the platform, Mini Netflix implements a dual-path onboarding strategy:
1. **Explicit Onboarding (Active Profiling)**: During account creation, the user is prompted to make quick taste choices (select preferred industry and 3 starting favorite movies from a grid of popular titles). This instantly seeds their User Profile Vector, allowing Content-Based filtering to provide personalized recommendations on their very first homepage view.
2. **Global Popularity Fallback (Non-Personalized / Guest Mode)**: If a user chooses to "Continue as Guest", the system defaults to showing what everyone likes. It queries the database for the highest-rated or most-watched movies overall (e.g., "Trending Now" or "Top Rated" rows). As the guest starts interacting (liking/watching movies), the system progressively personalizes their session in real-time.

---

## 8. System Architecture

```
┌─────────────────────┐
│   Data Layer         │  TMDB API + MovieLens CSV → cleaned, merged dataset
└──────────┬───────────┘
           │
┌──────────▼───────────┐
│  ML Layer (Python)    │  TF-IDF + Cosine Similarity (content-based)
│                        │  SVD/ALS Matrix Factorization (collaborative)
│                        │  Hybrid scoring logic
└──────────┬───────────┘
           │  (models serialized / served via API)
┌──────────▼───────────┐
│  Backend API           │  FastAPI (Python) or Flask
│                        │  Endpoints: /recommend, /search, /movie/:id, /trending
└──────────┬───────────┘
           │
┌──────────▼───────────┐
│  Frontend (React)    │  Netflix-style UI: hero banner, carousels, hover cards
└───────────────────────┘
```

---

## 9. Tech Stack

| Layer | Technology |
|---|---|
| Data processing | Python, Pandas, NumPy |
| ML | scikit-learn (TF-IDF, cosine similarity), `surprise` or `implicit` (collaborative filtering) |
| Backend API | FastAPI (recommended — async, auto docs via Swagger) |
| Frontend | React + TypeScript + Tailwind CSS, Framer Motion for carousel/hover animations |
| Database | SQLite (relational database file local to backend) |
| Hosting | Frontend on Vercel/Netlify, backend API on Render/Railway |
| Optional AI layer | Gemini API (Deferred for future versions) |

---

## 10. UI/UX Plan

- **Hero banner:** rotating featured movie with trailer/backdrop, matching Netflix's landing pattern
- **Genre-based carousels:** horizontally scrollable rows ("Bollywood Blockbusters," "Hollywood Thrillers," "Because you watched…")
- **Hover-preview cards:** poster scales up on hover, shows quick synopsis + genre tags
- **Toggle/filter:** Hollywood / Bollywood / All — directly addresses your dataset's dual-industry design
- **Search bar:** standard search, with optional Gemini-powered natural language mode
- **Detail page:** full metadata, cast, similar movies row (content-based output surfaced directly)

Given your design sensibility from the portfolio project (A24-inspired, cinematic), this is a great excuse to bring that same visual language here — dark theme, bold poster-driven layout, subtle motion on scroll/hover.

---

## 11. Evaluation Metrics

| Metric | Applies to | Purpose |
|---|---|---|
| RMSE / MAE | Collaborative filtering | Rating prediction accuracy on held-out MovieLens data |
| Precision@K, Recall@K | Both models | Are the top-K recommendations actually relevant? |
| Coverage | Hybrid system | What % of the catalog can realistically be recommended (checks against cold-start blind spots) |
| Diversity/Novelty | Hybrid system | Are recommendations too repetitive (same 5 genres) or genuinely varied? |

Include a short comparison table in your final report: content-based alone vs. collaborative alone vs. hybrid, across these metrics — this single table does a lot of work in demonstrating ML rigor to evaluators.

---

## 12. Project Timeline (Suggested — adjust to your program's duration)

| Phase | Task | Est. Duration |
|---|---|---|
| 1 | Data collection (TMDB API pull, MovieLens download, cleaning/merging) | Week 1 |
| 2 | Exploratory Data Analysis + dataset documentation | Week 1–2 |
| 3 | Build & evaluate content-based model | Week 2 |
| 4 | Build & evaluate collaborative filtering model | Week 3 |
| 5 | Build hybrid layer + evaluation comparison | Week 3–4 |
| 6 | Backend API development | Week 4 |
| 7 | Frontend development (Netflix-style UI) | Week 5–6 |
| 8 | Integration + end-to-end testing | Week 6–7 |
| 9 | (Optional) Gemini natural-language search layer | Week 7 |
| 10 | Deployment + final report + presentation prep | Week 8 |

---

## 13. Deliverables

1. Cleaned, documented dataset (TMDB + MovieLens merge)
2. Trained ML models (content-based + collaborative + hybrid) with evaluation report
3. Working backend API (with Swagger/OpenAPI docs if using FastAPI)
4. Deployed frontend (live Vercel link)
5. Final project report (problem, approach, architecture, metrics, screenshots)
6. Presentation deck for the capstone review

---

## 14. Potential Challenges & Mitigations

| Challenge | Mitigation |
|---|---|
| TMDB Bollywood metadata sometimes thin (missing keywords/cast) | Backfill using Kaggle IMDb India dataset |
| No real ratings for TMDB-only (non-MovieLens) movies | Hybrid model falls back to content-based score for those movies |
| TMDB API rate limits during bulk pull | Cache responses locally after first pull; don't re-fetch on every run |
| Cosine similarity matrix size grows fast with dataset size | Keep catalog to ~3–5K movies, or use sparse matrix representations |
| Frontend polish taking longer than the ML work | Timebox the UI phase; reuse component patterns from your portfolio project (carousels, Framer Motion transitions) |

---

## 15. Stretch Goals (Optional, if time permits)

- Gemini-powered natural language / mood-based search (Deferred for MVP)
- "Continue watching" simulated user session state
- Trending-now row based on simulated engagement metrics
- Multi-language support (Hindi/English UI toggle) — nice thematic tie-in given the dual-industry dataset

---

### Next Steps
Once you confirm this draft, natural next documents to produce (following your usual workflow) would be a **TRD** (technical requirements — API contracts, data schema, model specs) and a **Dashboard/UI wireframe**, before moving into build phase.
