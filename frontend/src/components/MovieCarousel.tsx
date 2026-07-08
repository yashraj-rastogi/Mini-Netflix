import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import type { MovieSummary } from "../types";
import MovieCard from "./MovieCard";

interface Props {
  title: string;
  movies: MovieSummary[];
  loading?: boolean;
  onMovieClick: (movie: MovieSummary) => void;
}

const SKELETON_COUNT = 6;

const MovieCarousel: React.FC<Props> = ({ title, movies, loading, onMovieClick }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(true);

  const scroll = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = el.clientWidth * 0.75;
    el.scrollBy({ left: dir === "right" ? amount : -amount, behavior: "smooth" });
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setShowLeft(el.scrollLeft > 10);
    setShowRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 10);
  };

  if (!loading && movies.length === 0) return null;

  return (
    <motion.div
      className="mb-8"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <h2 className="row-title">{title}</h2>

      <div className="relative group">
        {/* Left arrow */}
        {showLeft && (
          <button
            onClick={() => scroll("left")}
            className="absolute left-0 top-0 bottom-0 z-10 w-12 flex items-center justify-center
                       bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200
                       hover:bg-black/80"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-6 h-6 text-white" />
          </button>
        )}

        {/* Right arrow */}
        {showRight && (
          <button
            onClick={() => scroll("right")}
            className="absolute right-0 top-0 bottom-0 z-10 w-12 flex items-center justify-center
                       bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200
                       hover:bg-black/80"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-6 h-6 text-white" />
          </button>
        )}

        {/* Scroll container */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex gap-3 overflow-x-auto no-scrollbar px-12 pb-2"
        >
          {loading
            ? Array.from({ length: SKELETON_COUNT }).map((_, i) => (
                <div key={i} className="skeleton flex-shrink-0 w-40 h-60 rounded-md" />
              ))
            : movies.map(movie => (
                <MovieCard key={movie.movie_id} movie={movie} onClick={onMovieClick} />
              ))}
        </div>
      </div>
    </motion.div>
  );
};

export default MovieCarousel;
