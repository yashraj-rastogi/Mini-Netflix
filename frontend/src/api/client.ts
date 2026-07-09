import axios from "axios";
import type { MovieSummary, MovieDetail, User, RecommendationResponse, Industry } from "../types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
  timeout: 10_000,
});

// ── Movies ────────────────────────────────────────────────────────────────────
export const getTrending = async (industry: Industry = "all", limit = 40): Promise<MovieSummary[]> => {
  const { data } = await api.get("/movies/trending", { params: { industry, limit } });
  return data;
};

export const getMoviesByGenre = async (genre: string, industry: Industry = "all", limit = 20): Promise<MovieSummary[]> => {
  const { data } = await api.get(`/movies/genre/${encodeURIComponent(genre)}`, {
    params: { industry, limit },
  });
  return data;
};

export const getMovieDetail = async (movieId: string): Promise<MovieDetail> => {
  const { data } = await api.get(`/movies/${movieId}`);
  return data;
};

// ── Recommendations ────────────────────────────────────────────────────────────
export const getSimilarMovies = async (movieId: string, limit = 12): Promise<RecommendationResponse> => {
  const { data } = await api.get(`/recommend/${movieId}`, { params: { limit } });
  return data;
};

export const getRecommendationsForUser = async (userId: string, limit = 20): Promise<RecommendationResponse> => {
  const { data } = await api.get(`/recommend/user/${userId}`, { params: { limit } });
  return data;
};

// ── Search ─────────────────────────────────────────────────────────────────────
export const searchMovies = async (q: string, industry: Industry = "all", limit = 30): Promise<MovieSummary[]> => {
  const { data } = await api.get("/search", { params: { q, industry, limit } });
  return data;
};

// ── Users ──────────────────────────────────────────────────────────────────────
export const registerUser = async (payload: {
  display_name: string;
  preferred_industry: Industry;
  liked_movies: string[];
}): Promise<User> => {
  const { data } = await api.post("/users/register", payload);
  return data;
};

export const getUserProfile = async (userId: string): Promise<User> => {
  const { data } = await api.get(`/users/${userId}`);
  return data;
};

export const recordInteraction = async (
  userId: string,
  movieId: string,
  type: "like" | "watch" | "watchlist"
): Promise<void> => {
  await api.post(`/users/${userId}/interactions`, { movie_id: movieId, type });
};

export const getRegisteredUsers = async (): Promise<User[]> => {
  const { data } = await api.get("/users");
  return data;
};

export const getBulkMovies = async (movieIds: string[]): Promise<MovieSummary[]> => {
  if (!movieIds || movieIds.length === 0) return [];
  const { data } = await api.post("/movies/bulk", movieIds);
  return data;
};
