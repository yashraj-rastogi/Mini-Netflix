import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Info, ChevronLeft, ChevronRight } from "lucide-react";
import type { MovieSummary } from "../types";

interface Props {
  movies: MovieSummary[];
  onInfoClick: (movie: MovieSummary) => void;
}

const ROTATION_INTERVAL = 8000;

const HeroBanner: React.FC<Props> = ({ movies, onInfoClick }) => {
  const [current, setCurrent] = useState(0);
  const featured = movies.slice(0, 6);

  useEffect(() => {
    if (featured.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent(prev => (prev + 1) % featured.length);
    }, ROTATION_INTERVAL);
    return () => clearInterval(timer);
  }, [featured.length]);

  if (featured.length === 0) {
    return <div className="skeleton h-[75vh] w-full" />;
  }

  const movie = featured[current];

  return (
    <div className="relative h-[75vh] min-h-[500px] overflow-hidden">
      {/* Backdrop */}
      <AnimatePresence mode="wait">
        <motion.div
          key={movie.movie_id}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8 }}
        >
          <img
            src={movie.backdrop_path || movie.poster_path}
            alt={movie.title}
            className="w-full h-full object-cover"
          />
        </motion.div>
      </AnimatePresence>

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-hero-gradient" />
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-bottom-fade" />
      <div className="absolute inset-0 bg-gradient-to-t from-netflix-black via-transparent to-transparent" />

      {/* Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={movie.movie_id + "_info"}
          className="absolute bottom-32 left-12 max-w-xl"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          {/* Industry badge */}
          <span className={`badge mb-3 text-xs ${movie.industry === "bollywood" ? "badge-red" : "badge-muted"}`}>
            {movie.industry === "bollywood" ? "Bollywood" : "Hollywood"}
          </span>

          <h1 className="font-display text-5xl font-black text-white leading-tight text-shadow mb-3">
            {movie.title}
          </h1>

          <div className="flex items-center gap-3 mb-4">
            <span className="text-green-400 font-semibold text-sm">
              {Math.round(movie.vote_average * 10)}% Match
            </span>
            <span className="text-netflix-light text-sm">{movie.release_date?.slice(0, 4)}</span>
            {movie.genres.slice(0, 2).map(g => (
              <span key={g} className="text-netflix-muted text-sm">{g}</span>
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex gap-3">
            <button
              className="btn-primary"
              onClick={() => onInfoClick(movie)}
              aria-label={`More info about ${movie.title}`}
            >
              <Play className="w-5 h-5 fill-black" />
              Play
            </button>
            <button
              className="btn-secondary"
              onClick={() => onInfoClick(movie)}
              aria-label={`More info about ${movie.title}`}
            >
              <Info className="w-5 h-5" />
              More Info
            </button>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Slide indicators */}
      {featured.length > 1 && (
        <div className="absolute bottom-8 right-12 flex items-center gap-2">
          <button
            onClick={() => setCurrent(p => (p - 1 + featured.length) % featured.length)}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition"
            aria-label="Previous featured movie"
          >
            <ChevronLeft className="w-4 h-4 text-white" />
          </button>

          {featured.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`transition-all duration-300 rounded-full ${
                i === current ? "w-6 h-2 bg-white" : "w-2 h-2 bg-white/40"
              }`}
              aria-label={`Go to featured movie ${i + 1}`}
            />
          ))}

          <button
            onClick={() => setCurrent(p => (p + 1) % featured.length)}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition"
            aria-label="Next featured movie"
          >
            <ChevronRight className="w-4 h-4 text-white" />
          </button>
        </div>
      )}
    </div>
  );
};

export default HeroBanner;
