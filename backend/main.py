"""
main.py
───────
FastAPI application entrypoint.
Loads ML model artifacts at startup so routes have zero initialization latency.

Start dev server:
    uvicorn main:app --reload --port 8000

Swagger UI: http://localhost:8000/docs
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os

from recommender import engine
from routes import router

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load ML models at startup — once, not per-request."""
    log.info("🚀  Mini Netflix API starting up…")
    loaded = engine.load()
    if not loaded:
        log.warning(
            "⚠️  Running WITHOUT ML models — only popularity-based fallback is available.\n"
            "   Run the ingestion pipeline + train_models.py to enable recommendations."
        )
    yield
    log.info("🛑  Mini Netflix API shutting down.")


app = FastAPI(
    title="Mini Netflix API",
    description=(
        "AI-powered movie recommendation system for a dual Hollywood + Bollywood catalog.\n\n"
        "Built with FastAPI, scikit-learn TF-IDF (content-based) + SVD via Surprise (collaborative filtering)."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ───────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ────────────────────────────────────────────────────────────────────
app.include_router(router)


@app.get("/health", tags=["Health"])
def health():
    return {
        "status": "ok",
        "models_loaded": engine.ready,
        "movie_count": len(engine.movie_indices),
    }
