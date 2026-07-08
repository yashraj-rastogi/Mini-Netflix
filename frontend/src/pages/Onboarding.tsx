import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import type { MovieSummary, Industry } from "../types";
import { getTrending } from "../api/client";
import { useUser } from "../context/UserContext";

const INDUSTRIES: { label: string; value: Industry; emoji: string; desc: string }[] = [
  { label: "Hollywood", value: "hollywood", emoji: "🎬", desc: "English blockbusters & indie films" },
  { label: "Bollywood", value: "bollywood", emoji: "🎭", desc: "Hindi films, masala & new-wave cinema" },
  { label: "Both", value: "all", emoji: "🌍", desc: "The full mixed catalog — no filter" },
];

const Onboarding: React.FC = () => {
  const { login } = useUser();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [selectedIndustry, setSelectedIndustry] = useState<Industry>("all");
  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [selectedMovies, setSelectedMovies] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load starter movies when industry is selected
  useEffect(() => {
    if (step !== 2) return;
    setLoading(true);
    getTrending(selectedIndustry, 18)
      .then(setMovies)
      .catch(() => setMovies([]))
      .finally(() => setLoading(false));
  }, [selectedIndustry, step]);

  const toggleMovie = (id: string) => {
    setSelectedMovies(prev =>
      prev.includes(id) ? prev.filter(m => m !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await login(name.trim(), selectedIndustry, selectedMovies);
      navigate("/");
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-netflix-black flex flex-col items-center justify-center px-4 py-16">
      {/* Logo */}
      <div className="mb-10 text-center">
        <span className="font-display font-black tracking-tight text-3xl">
          <span className="text-netflix-red">Mini</span>
          <span className="text-white"> Netflix</span>
        </span>
        <p className="text-netflix-muted text-sm mt-1">Let's set up your profile</p>
      </div>

      {/* Step 1: Name + Industry */}
      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            className="w-full max-w-lg"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.3 }}
          >
            <h1 className="font-display text-3xl font-bold text-white mb-2">What's your name?</h1>
            <p className="text-netflix-muted text-sm mb-8">We'll use this to personalize your experience.</p>

            <input
              id="onboarding-name-input"
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && name.trim() && setStep(2)}
              className="w-full bg-white/5 border border-white/15 rounded-xl px-5 py-4 text-white
                         placeholder:text-netflix-muted text-base outline-none mb-8
                         focus:border-netflix-red transition"
              autoFocus
            />

            <h2 className="font-display text-xl font-bold text-white mb-4">Your preference?</h2>
            <div className="grid grid-cols-3 gap-3 mb-8">
              {INDUSTRIES.map(opt => (
                <button
                  key={opt.value}
                  id={`onboarding-industry-${opt.value}`}
                  onClick={() => setSelectedIndustry(opt.value)}
                  className={`p-4 rounded-xl border text-center transition-all duration-200
                              ${selectedIndustry === opt.value
                                ? "border-netflix-red bg-netflix-red/10 text-white"
                                : "border-white/10 bg-white/5 text-netflix-muted hover:border-white/20"}`}
                >
                  <div className="text-3xl mb-2">{opt.emoji}</div>
                  <div className="font-semibold text-sm">{opt.label}</div>
                  <div className="text-xs mt-1 opacity-60">{opt.desc}</div>
                </button>
              ))}
            </div>

            <button
              id="onboarding-next-btn"
              onClick={() => name.trim() && setStep(2)}
              disabled={!name.trim()}
              className="w-full btn-red justify-center py-4 text-base disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next — Pick your favorites <ChevronRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            className="w-full max-w-3xl"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.3 }}
          >
            <h1 className="font-display text-3xl font-bold text-white mb-1">
              Pick 3 movies you love
            </h1>
            <p className="text-netflix-muted text-sm mb-8">
              This instantly builds your taste profile. {selectedMovies.length}/3 selected.
            </p>

            {loading ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {Array.from({ length: 18 }).map((_, i) => (
                  <div key={i} className="skeleton aspect-[2/3] rounded-lg" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 mb-8">
                {movies.map(movie => {
                  const selected = selectedMovies.includes(movie.movie_id);
                  const disabled = !selected && selectedMovies.length >= 3;
                  return (
                    <motion.button
                      key={movie.movie_id}
                      id={`onboarding-movie-${movie.movie_id}`}
                      onClick={() => !disabled && toggleMovie(movie.movie_id)}
                      className={`relative aspect-[2/3] rounded-lg overflow-hidden border-2 transition-all duration-200
                                  ${selected ? "border-netflix-red scale-[1.03]" : "border-transparent"}
                                  ${disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer hover:border-white/30"}`}
                      whileTap={!disabled ? { scale: 0.96 } : {}}
                    >
                      <img
                        src={movie.poster_path || "https://placehold.co/100x150/1f1f1f/808080?text=?"}
                        alt={movie.title}
                        className="w-full h-full object-cover"
                      />
                      {selected && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="absolute inset-0 bg-netflix-red/30 flex items-center justify-center"
                        >
                          <Check className="w-8 h-8 text-white drop-shadow" />
                        </motion.div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 p-2">
                        <p className="text-white text-[10px] font-medium line-clamp-2">{movie.title}</p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={() => setStep(1)} className="btn-secondary flex-1 justify-center py-3">
                Back
              </button>
              <button
                id="onboarding-finish-btn"
                onClick={handleSubmit}
                disabled={submitting}
                className="btn-red flex-1 justify-center py-3 disabled:opacity-60"
              >
                {submitting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Setting up…</>
                ) : (
                  <>Let's go! <ChevronRight className="w-4 h-4" /></>
                )}
              </button>
            </div>
            <button
              onClick={handleSubmit}
              className="w-full mt-3 text-netflix-muted text-sm hover:text-white transition"
            >
              Skip movie selection →
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Onboarding;
