import React from "react";
import { motion } from "framer-motion";
import { Star, Heart } from "lucide-react";
import type { MovieSummary } from "../types";
import { useUser } from "../context/UserContext";

interface Props {
  movie: MovieSummary;
  onClick: (movie: MovieSummary) => void;
}

const FALLBACK_POSTER = "https://placehold.co/160x240/1f1f1f/808080?text=No+Image";

const MovieCard: React.FC<Props> = ({ movie, onClick }) => {
  const { hasLiked, likeMovie } = useUser();
  const liked = hasLiked(movie.movie_id);

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    likeMovie(movie.movie_id);
  };

  return (
    <motion.div
      layout
      whileHover={{ scale: 1.08, zIndex: 10 }}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.2 }}
      className="relative flex-shrink-0 w-40 h-60 cursor-pointer rounded-md overflow-hidden group"
      onClick={() => onClick(movie)}
    >
      {/* Poster */}
      <img
        src={movie.poster_path || FALLBACK_POSTER}
        alt={movie.title}
        className="absolute inset-0 w-full h-full object-cover"
        loading="lazy"
        onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_POSTER; }}
      />

      {/* Bottom gradient overlay */}
      <div className="absolute inset-0 bg-card-gradient opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

      {/* Info revealed on hover */}
      <div className="absolute bottom-0 left-0 right-0 p-2 translate-y-full group-hover:translate-y-0 transition-transform duration-200">
        <p className="text-white text-xs font-semibold line-clamp-2 text-shadow">{movie.title}</p>
        <div className="flex items-center gap-1 mt-1">
          <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
          <span className="text-yellow-400 text-xs">{movie.vote_average.toFixed(1)}</span>
          {movie.genres[0] && (
            <span className="text-netflix-muted text-xs ml-1">{movie.genres[0]}</span>
          )}
        </div>
      </div>

      {/* Like button */}
      <button
        onClick={handleLike}
        aria-label={liked ? "Unlike" : "Like"}
        className={`absolute top-2 right-2 p-1.5 rounded-full transition-all duration-200
                    opacity-0 group-hover:opacity-100
                    ${liked ? "bg-netflix-red" : "bg-black/60 hover:bg-netflix-red"}`}
      >
        <Heart className={`w-3.5 h-3.5 ${liked ? "fill-white text-white" : "text-white"}`} />
      </button>

      {/* Industry badge */}
      <div className="absolute top-2 left-2">
        <span className={`badge text-[10px] ${movie.industry === "bollywood" ? "badge-red" : "badge-muted"}`}>
          {movie.industry === "bollywood" ? "BW" : "HW"}
        </span>
      </div>
    </motion.div>
  );
};

export default MovieCard;
