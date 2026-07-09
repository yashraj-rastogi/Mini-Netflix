// Types mirroring the Pydantic schemas from the backend

export interface MovieSummary {
  movie_id: string;
  title: string;
  industry: "hollywood" | "bollywood";
  poster_path: string;
  backdrop_path: string;
  vote_average: number;
  popularity: number;
  release_date: string;
  genres: string[];
}

export interface MovieDetail extends MovieSummary {
  original_language: string;
  cast: string[];
  director: string;
  keywords: string[];
  overview: string;
}

export interface User {
  user_id: string;
  display_name: string;
  user_type: "registered" | "guest";
  preferred_industry: "hollywood" | "bollywood" | "all";
  watch_history: string[];
  liked_movies: string[];
  watchlist: string[];
}

export interface RecommendationResponse {
  movies: MovieSummary[];
  source: "content_based" | "hybrid" | "popularity_fallback";
}

export type Industry = "all" | "hollywood" | "bollywood";
