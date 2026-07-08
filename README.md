# MiniFlix — AI-Powered Movie Recommendation System

> Capstone Project | AIML Training Program | SRMCEM, Lucknow  
> **Author:** Yashraj Rastogi

A dual-industry (Hollywood + Bollywood) movie recommendation system with a Netflix-style UI,
powered by a hybrid of Content-Based Filtering (TF-IDF + cosine similarity) and
Collaborative Filtering (SVD matrix factorization).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS + Framer Motion |
| Backend API | FastAPI (Python) |
| Database | SQLite |
| Content Model | TF-IDF + Cosine Similarity (scikit-learn) |
| CF Model | SVD (scikit-surprise) |
| Data Source | TMDB API + MovieLens ml-latest-small |

---

## Project Structure

```
Mini Netflix/
├── backend/
│   ├── main.py               ← FastAPI entrypoint
│   ├── routes.py             ← All API endpoints
│   ├── recommender.py        ← Hybrid recommendation engine
│   ├── database.py           ← SQLite query helpers
│   ├── models.py             ← Pydantic schemas
│   ├── requirements.txt
│   ├── .env.example          ← Copy → .env, add TMDB key
│   ├── data/                 ← SQLite DB + raw data cache
│   ├── models/               ← Serialized ML artifacts
│   ├── notebooks/
│   │   └── eda_and_modeling.ipynb
│   └── scripts/
│       ├── fetch_tmdb.py     ← 1. Pull TMDB data
│       ├── build_id_mapping.py ← 2. MovieLens ID mapping
│       ├── clean_merge.py    ← 3. Clean + build SQLite
│       ├── train_models.py   ← 4. Train TF-IDF + SVD
│       └── evaluate.py       ← 5. Offline metrics
└── frontend/
    └── src/
        ├── api/client.ts     ← Axios API layer
        ├── context/UserContext.tsx
        ├── hooks/useHomeRows.ts
        ├── pages/
        │   ├── Welcome.tsx   ← Guest vs. Register landing
        │   ├── Onboarding.tsx ← Active profiling
        │   ├── Home.tsx      ← Homepage carousels
        │   └── Search.tsx    ← Search results
        └── components/
            ├── Navbar.tsx
            ├── HeroBanner.tsx
            ├── MovieCarousel.tsx
            ├── MovieCard.tsx
            ├── MovieModal.tsx
            └── IndustryToggle.tsx
```

---

## Setup

### Prerequisites
- Python 3.11+
- Node.js 18+
- A [TMDB API key](https://www.themoviedb.org/settings/api) (free account)

### Backend Setup

```bash
cd backend

# Install Python dependencies
pip install -r requirements.txt

# Configure environment
copy .env.example .env
# → Edit .env and add your TMDB_API_KEY

# Run ingestion pipeline (in order)
python scripts/fetch_tmdb.py       # ~5–10 min (fetches ~4000 movies)
python scripts/build_id_mapping.py # downloads MovieLens, builds ID map
python scripts/clean_merge.py      # cleans data, writes to SQLite
python scripts/train_models.py     # trains TF-IDF + SVD, saves artifacts

# Start API server
uvicorn main:app --reload --port 8000
# → API docs: http://localhost:8000/docs
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
# → App: http://localhost:5173
```

---

## Recommendation Pipeline

```
final_score = α × content_similarity_score + (1 − α) × CF_score

where α = 0.5 (tunable via HYBRID_ALPHA in .env)

Cold-start fallback:
  - New movie (not in MovieLens) → pure content-based score
  - New user (no history) → popularity-based trending fallback
```

---

## Evaluation

Run offline metrics (RMSE, MAE, Precision@K, Recall@K, Coverage):

```bash
cd backend
python scripts/evaluate.py
```

---

## User Flows

1. **Guest**: Land → Browse trending → Hover poster → Click for modal → Like/Watch → "For You" row personalizes
2. **Registered**: Welcome → Onboarding (name + industry + 3 movies) → Home with pre-populated "For You" row

---

## Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel / Netlify (static) |
| Backend | Render / Railway (free tier) |
| Database | SQLite file bundled with backend |
