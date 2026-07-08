import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Search as SearchIcon, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "../components/Navbar";
import MovieCard from "../components/MovieCard";
import MovieModal from "../components/MovieModal";
import type { MovieSummary, Industry } from "../types";
import { searchMovies } from "../api/client";
import { useUser } from "../context/UserContext";

const Search: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const { industry } = useUser();

  const [query, setQuery] = useState(initialQ);
  const [results, setResults] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState<MovieSummary | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const doSearch = useCallback(async (q: string, ind: Industry) => {
    if (!q.trim()) { setResults([]); setHasSearched(false); return; }
    setLoading(true);
    setHasSearched(true);
    try {
      const res = await searchMovies(q.trim(), ind);
      setResults(res);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-search on URL param
  useEffect(() => {
    if (initialQ) doSearch(initialQ, industry);
  }, [initialQ, industry]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(query ? { q: query } : {});
    doSearch(query, industry);
  };

  return (
    <div className="min-h-screen bg-netflix-black pt-20">
      <Navbar />

      <div className="px-8 md:px-16 py-8">
        {/* Search bar */}
        <form onSubmit={handleSubmit} className="relative max-w-2xl mb-10">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-netflix-muted" />
          <input
            id="search-input"
            type="text"
            placeholder="Search movies, genres, cast…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-white/5 border border-white/15 rounded-xl pl-12 pr-12 py-4
                       text-white placeholder:text-netflix-muted text-base outline-none
                       focus:border-netflix-red transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => { setQuery(""); setResults([]); setHasSearched(false); }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-netflix-muted hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Loading skeletons */}
        {loading && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-4">
            {Array.from({ length: 14 }).map((_, i) => (
              <div key={i} className="skeleton aspect-[2/3] rounded-md" />
            ))}
          </div>
        )}

        {/* Results */}
        {!loading && hasSearched && (
          <>
            <p className="text-netflix-muted text-sm mb-6">
              {results.length === 0
                ? `No results for "${query}"`
                : `${results.length} result${results.length !== 1 ? "s" : ""} for "${query}"`}
            </p>

            <AnimatePresence>
              {results.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center py-24"
                >
                  <p className="text-5xl mb-4">🎬</p>
                  <p className="text-netflix-light text-xl font-semibold mb-2">No movies found</p>
                  <p className="text-netflix-muted">Try a different title, genre, or cast member</p>
                </motion.div>
              ) : (
                <motion.div
                  className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-4"
                  initial="hidden"
                  animate="visible"
                  variants={{ visible: { transition: { staggerChildren: 0.04 } } }}
                >
                  {results.map(movie => (
                    <motion.div
                      key={movie.movie_id}
                      variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
                    >
                      <MovieCard movie={movie} onClick={setSelectedMovie} />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}

        {/* Empty state (no search yet) */}
        {!loading && !hasSearched && (
          <div className="text-center py-32">
            <p className="text-6xl mb-6">🔍</p>
            <p className="text-netflix-light text-2xl font-display font-bold mb-3">Find your next movie</p>
            <p className="text-netflix-muted">Search by title, genre, director, or cast</p>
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

export default Search;
