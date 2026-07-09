import React, { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import MovieCard from "../components/MovieCard";
import MovieModal from "../components/MovieModal";
import type { MovieSummary } from "../types";
import { getBulkMovies } from "../api/client";
import { useUser } from "../context/UserContext";
import { Film, Heart, Eye, Bookmark } from "lucide-react";
import { motion } from "framer-motion";

const Library: React.FC = () => {
  const { user } = useUser();
  const [likedMovies, setLikedMovies] = useState<MovieSummary[]>([]);
  const [watchedMovies, setWatchedMovies] = useState<MovieSummary[]>([]);
  const [watchlistMovies, setWatchlistMovies] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMovie, setSelectedMovie] = useState<MovieSummary | null>(null);

  const fetchLibrary = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [liked, watched, watchlist] = await Promise.all([
        getBulkMovies(user.liked_movies),
        getBulkMovies(user.watch_history),
        getBulkMovies(user.watchlist),
      ]);
      setLikedMovies(liked);
      setWatchedMovies(watched);
      setWatchlistMovies(watchlist);
    } catch (err) {
      console.error("Failed to load library:", err);
    } finally {
      setLoading(false);
    }
  };

  // Reload library movies whenever the user's lists change
  useEffect(() => {
    fetchLibrary();
  }, [JSON.stringify(user?.liked_movies), JSON.stringify(user?.watch_history), JSON.stringify(user?.watchlist)]);

  return (
    <div className="min-h-screen bg-netflix-black pt-24 pb-16">
      <Navbar />

      <div className="px-8 md:px-16">
        <h1 className="font-display text-3xl font-black text-white mb-10 tracking-wide flex items-center gap-2">
          <Film className="w-8 h-8 text-netflix-red" />
          My Library
        </h1>

        {loading ? (
          <div className="space-y-12">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx}>
                <div className="skeleton h-6 w-48 mb-6" />
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-4">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="skeleton aspect-[2/3] rounded-md" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-14">
            {/* ── Watchlist Section ────────────────────────────────────── */}
            <section>
              <h2 className="text-xl font-bold text-netflix-light mb-6 flex items-center gap-2 border-b border-white/10 pb-2">
                <Bookmark className="w-5 h-5 text-netflix-red fill-netflix-red" />
                My Watchlist ({watchlistMovies.length})
              </h2>

              {watchlistMovies.length === 0 ? (
                <div className="glass p-8 text-center text-netflix-muted rounded-xl border border-white/5">
                  <p className="text-lg font-medium text-netflix-light mb-1">Your watchlist is empty</p>
                  <p className="text-sm">Click "Watchlist" inside any movie details modal to save it here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-4">
                  {watchlistMovies.map((movie) => (
                    <motion.div
                      key={`watchlist-${movie.movie_id}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <MovieCard movie={movie} onClick={setSelectedMovie} />
                    </motion.div>
                  ))}
                </div>
              )}
            </section>

            {/* ── Liked Movies Section ─────────────────────────────────── */}
            <section>
              <h2 className="text-xl font-bold text-netflix-light mb-6 flex items-center gap-2 border-b border-white/10 pb-2">
                <Heart className="w-5 h-5 text-netflix-red fill-netflix-red" />
                Liked Movies ({likedMovies.length})
              </h2>

              {likedMovies.length === 0 ? (
                <div className="glass p-8 text-center text-netflix-muted rounded-xl border border-white/5">
                  <p className="text-lg font-medium text-netflix-light mb-1">No liked movies yet</p>
                  <p className="text-sm">Click the heart icon on any movie card to add it here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-4">
                  {likedMovies.map((movie) => (
                    <motion.div
                      key={`liked-${movie.movie_id}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <MovieCard movie={movie} onClick={setSelectedMovie} />
                    </motion.div>
                  ))}
                </div>
              )}
            </section>

            {/* ── Watch History Section ───────────────────────────────── */}
            <section>
              <h2 className="text-xl font-bold text-netflix-light mb-6 flex items-center gap-2 border-b border-white/10 pb-2">
                <Eye className="w-5 h-5 text-netflix-red" />
                Watch History ({watchedMovies.length})
              </h2>

              {watchedMovies.length === 0 ? (
                <div className="glass p-8 text-center text-netflix-muted rounded-xl border border-white/5">
                  <p className="text-lg font-medium text-netflix-light mb-1">Your watch history is empty</p>
                  <p className="text-sm">Mark movies as watched inside their details modal to track them here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-4">
                  {watchedMovies.map((movie) => (
                    <motion.div
                      key={`watched-${movie.movie_id}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <MovieCard movie={movie} onClick={setSelectedMovie} />
                    </motion.div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      <MovieModal
        movie={selectedMovie}
        onClose={() => setSelectedMovie(null)}
        onMovieClick={setSelectedMovie}
      />
    </div>
  );
};

export default Library;
