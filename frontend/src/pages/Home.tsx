import React, { useState } from "react";
import Navbar from "../components/Navbar";
import HeroBanner from "../components/HeroBanner";
import MovieCarousel from "../components/MovieCarousel";
import MovieModal from "../components/MovieModal";
import type { MovieSummary } from "../types";
import { useUser } from "../context/UserContext";
import { useHomeRows } from "../hooks/useHomeRows";

const Home: React.FC = () => {
  const { user, industry } = useUser();
  const rows = useHomeRows(
    industry,
    user?.user_type === "registered" ? user.user_id : undefined,
    user?.liked_movies,
    user?.watch_history
  );
  const [selectedMovie, setSelectedMovie] = useState<MovieSummary | null>(null);

  // Hero movies: use trending row (first non-empty row with backdrop)
  const heroMovies = rows[0]?.movies.filter(m => m.backdrop_path).slice(0, 6) ?? [];

  return (
    <div className="min-h-screen bg-netflix-black">
      <Navbar />

      {/* Hero */}
      <HeroBanner movies={heroMovies} onInfoClick={setSelectedMovie} />

      {/* Carousel rows */}
      <div className="relative -mt-16 z-10 pb-20">
        {rows.map(row => (
          <MovieCarousel
            key={row.title}
            title={row.title}
            movies={row.movies}
            loading={row.loading}
            onMovieClick={setSelectedMovie}
          />
        ))}
      </div>

      {/* Movie detail modal */}
      <MovieModal
        movie={selectedMovie}
        onClose={() => setSelectedMovie(null)}
        onMovieClick={setSelectedMovie}
      />
    </div>
  );
};

export default Home;
