import { useState, useEffect } from "react";
import type { MovieSummary } from "../types";
import type { Industry } from "../types";
import { getTrending, getMoviesByGenre, getRecommendationsForUser, getBulkMovies } from "../api/client";

interface Row {
  title: string;
  movies: MovieSummary[];
  loading: boolean;
}

const GENRES = ["Action", "Drama", "Thriller", "Comedy", "Science Fiction", "Romance", "Horror"];

export function useHomeRows(
  industry: Industry,
  userId?: string,
  likedIds: string[] = [],
  watchIds: string[] = []
) {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    let cancelled = false;

    const loadRows = async () => {
      // Start with skeleton rows
      const initial: Row[] = [
        { title: "🔥 Trending Now", movies: [], loading: true },
        ...(userId ? [{ title: "✨ For You", movies: [], loading: true }] : []),
        ...(likedIds.length > 0 ? [{ title: "❤️ My Liked Movies", movies: [], loading: true }] : []),
        ...(watchIds.length > 0 ? [{ title: "👁️ Watch History", movies: [], loading: true }] : []),
        ...GENRES.map(g => ({ title: g, movies: [], loading: true })),
      ];
      if (!cancelled) setRows(initial);

      // Trending
      const trending = await getTrending(industry, 20).catch(() => []);
      if (!cancelled) {
        setRows(prev => prev.map(r => r.title === "🔥 Trending Now" ? { ...r, movies: trending, loading: false } : r));
      }

      // For You (personalized)
      if (userId) {
        const forYou = await getRecommendationsForUser(userId, 20).catch(() => null);
        if (!cancelled && forYou) {
          setRows(prev => prev.map(r => r.title === "✨ For You" ? { ...r, movies: forYou.movies, loading: false } : r));
        }
      }

      // Liked Movies
      if (likedIds.length > 0) {
        const likedMovies = await getBulkMovies(likedIds).catch(() => []);
        if (!cancelled) {
          setRows(prev => prev.map(r => r.title === "❤️ My Liked Movies" ? { ...r, movies: likedMovies, loading: false } : r));
        }
      }

      // Watch History
      if (watchIds.length > 0) {
        const watchedMovies = await getBulkMovies(watchIds).catch(() => []);
        if (!cancelled) {
          setRows(prev => prev.map(r => r.title === "👁️ Watch History" ? { ...r, movies: watchedMovies, loading: false } : r));
        }
      }

      // Genre rows (parallel)
      await Promise.allSettled(
        GENRES.map(async (genre) => {
          const movies = await getMoviesByGenre(genre, industry, 20).catch(() => []);
          if (!cancelled) {
            setRows(prev =>
              prev.map(r =>
                r.title === genre
                  ? { ...r, movies, loading: false }
                  : r
              ).filter(r => r.loading || r.movies.length > 0)
            );
          }
        })
      );
    };

    loadRows();
    return () => { cancelled = true; };
  }, [industry, userId, JSON.stringify(likedIds), JSON.stringify(watchIds)]);

  return rows;
}
