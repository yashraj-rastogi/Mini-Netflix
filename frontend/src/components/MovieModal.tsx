import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Star, Heart, Check, ChevronRight, Plus, Minus } from "lucide-react";
import type { MovieSummary, MovieDetail } from "../types";
import { getMovieDetail, getSimilarMovies } from "../api/client";
import { useUser } from "../context/UserContext";
import MovieCard from "./MovieCard";

interface Props {
  movie: MovieSummary | null;
  onClose: () => void;
  onMovieClick: (movie: MovieSummary) => void;
}

const MovieModal: React.FC<Props> = ({ movie, onClose, onMovieClick }) => {
  const [detail, setDetail] = useState<MovieDetail | null>(null);
  const [similar, setSimilar] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const { hasLiked, hasWatched, hasWatchlisted, likeMovie, watchMovie, addToWatchlist } = useUser();

  useEffect(() => {
    if (!movie) return;
    setDetail(null);
    setSimilar([]);
    setLoading(true);

    Promise.all([
      getMovieDetail(movie.movie_id),
      getSimilarMovies(movie.movie_id, 12),
    ]).then(([d, r]) => {
      setDetail(d);
      setSimilar(r.movies);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [movie?.movie_id]);

  // Close on backdrop click
  const handleBackdrop = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <AnimatePresence>
      {movie && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleBackdrop}
        >
          <motion.div
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl bg-netflix-dark shadow-2xl"
            initial={{ scale: 0.9, y: 40 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 40 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
          >
            {/* Backdrop image */}
            <div className="relative h-64 md:h-80 overflow-hidden rounded-t-xl">
              <img
                src={detail?.backdrop_path || movie.backdrop_path || movie.poster_path}
                alt={movie.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-netflix-dark via-transparent to-transparent" />

              {/* Close button */}
              <button
                onClick={onClose}
                className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center
                           rounded-full bg-netflix-dark/80 hover:bg-netflix-dark transition"
                aria-label="Close modal"
              >
                <X className="w-5 h-5 text-white" />
              </button>

              {/* Title on backdrop */}
              <div className="absolute bottom-4 left-6">
                <h2 className="font-display text-3xl font-black text-white text-shadow">{movie.title}</h2>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              {/* Meta row */}
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="flex items-center gap-1 text-yellow-400 font-semibold">
                  <Star className="w-4 h-4 fill-yellow-400" />
                  {movie.vote_average.toFixed(1)}
                </span>
                <span className="text-netflix-muted">{movie.release_date?.slice(0, 4)}</span>
                <span className={`badge ${movie.industry === "bollywood" ? "badge-red" : "badge-muted"}`}>
                  {movie.industry === "bollywood" ? "Bollywood" : "Hollywood"}
                </span>
                {movie.genres.map(g => (
                  <span key={g} className="badge badge-muted">{g}</span>
                ))}
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 mb-5">
                <button
                  onClick={() => likeMovie(movie.movie_id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition
                              ${hasLiked(movie.movie_id)
                                ? "bg-netflix-red text-white"
                                : "bg-white/10 text-white hover:bg-white/20"}`}
                  aria-label={hasLiked(movie.movie_id) ? "Unlike" : "Like"}
                >
                  <Heart className={`w-4 h-4 ${hasLiked(movie.movie_id) ? "fill-white" : ""}`} />
                  {hasLiked(movie.movie_id) ? "Liked" : "Like"}
                </button>

                <button
                  onClick={() => watchMovie(movie.movie_id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition
                              ${hasWatched(movie.movie_id)
                                ? "bg-green-700 text-white"
                                : "bg-white/10 text-white hover:bg-white/20"}`}
                  aria-label={hasWatched(movie.movie_id) ? "Watched" : "Mark as watched"}
                >
                  <Check className="w-4 h-4" />
                  {hasWatched(movie.movie_id) ? "Watched" : "Mark Watched"}
                </button>

                <button
                  onClick={() => addToWatchlist(movie.movie_id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition
                              ${hasWatchlisted(movie.movie_id)
                                ? "bg-blue-600 text-white"
                                : "bg-white/10 text-white hover:bg-white/20"}`}
                  aria-label={hasWatchlisted(movie.movie_id) ? "Remove from watchlist" : "Add to watchlist"}
                >
                  {hasWatchlisted(movie.movie_id) ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {hasWatchlisted(movie.movie_id) ? "Watchlisted" : "Watchlist"}
                </button>
              </div>

              {/* Overview */}
              {loading && !detail && <div className="skeleton h-20 w-full mb-4 rounded" />}
              {detail?.overview && (
                <p className="text-netflix-light text-sm leading-relaxed mb-5">{detail.overview}</p>
              )}

              {/* Cast & Director */}
              {detail && (
                <div className="grid grid-cols-2 gap-4 text-sm mb-6">
                  {detail.director && (
                    <div>
                      <span className="text-netflix-muted">Director: </span>
                      <span className="text-netflix-light">{detail.director}</span>
                    </div>
                  )}
                  {detail.cast.length > 0 && (
                    <div>
                      <span className="text-netflix-muted">Cast: </span>
                      <span className="text-netflix-light">{detail.cast.slice(0, 4).join(", ")}</span>
                    </div>
                  )}
                </div>
              )}

              {/* More Like This */}
              {similar.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-1">
                    More Like This <ChevronRight className="w-4 h-4" />
                  </h3>
                  <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                    {similar.map(m => (
                      <MovieCard
                        key={m.movie_id}
                        movie={m}
                        onClick={(clicked) => { onClose(); setTimeout(() => onMovieClick(clicked), 200); }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MovieModal;
