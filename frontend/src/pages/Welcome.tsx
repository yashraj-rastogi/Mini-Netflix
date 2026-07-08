import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Play, UserPlus, ChevronRight } from "lucide-react";
import { useUser } from "../context/UserContext";

const Welcome: React.FC = () => {
  const { continueAsGuest } = useUser();
  const navigate = useNavigate();
  const [_hoveredCard, setHoveredCard] = useState<"guest" | "register" | null>(null);

  // Reserved for future poster-strip background animation

  const handleGuest = () => {
    continueAsGuest();
    navigate("/");
  };

  const handleRegister = () => {
    navigate("/onboarding");
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden">

      {/* ── Poster wall background ─────────────────────────────────── */}
      <div className="absolute inset-0 z-0">
        <img
          src="/poster-wall.jpg"
          alt=""
          role="presentation"
          className="w-full h-full object-cover object-center"
          style={{ opacity: 0.22 }}
        />
      </div>

      {/* ── Colour overlays on top of the poster wall ─────────────── */}
      {/* Dark vignette from all edges */}
      <div
        className="absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.82) 100%)",
        }}
      />
      {/* Bottom-to-top fade so cards sit on solid dark ground */}
      <div
        className="absolute bottom-0 left-0 right-0 h-64 z-0"
        style={{
          background: "linear-gradient(to top, #141414 10%, transparent 100%)",
        }}
      />
      {/* Top fade */}
      <div
        className="absolute top-0 left-0 right-0 h-32 z-0"
        style={{
          background: "linear-gradient(to bottom, #141414 0%, transparent 100%)",
        }}
      />

      {/* ── Logo ──────────────────────────────────────────────────── */}
      <motion.div
        className="relative z-10 text-center mb-14"
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
      >
        {/* Main title — Montserrat, two-tone */}
        <h1
          className="font-display font-black tracking-tight leading-none"
          style={{ fontSize: "clamp(2.8rem, 8vw, 5.5rem)" }}
        >
          <span className="text-netflix-red">Mini</span>
          <span className="text-white"> Netflix</span>
        </h1>

        <p className="text-netflix-muted text-base font-light mt-3 max-w-md mx-auto">
          AI-powered movie discovery across Hollywood &amp; Bollywood
        </p>
      </motion.div>

      {/* ── Cards ─────────────────────────────────────────────────── */}
      <motion.div
        className="relative z-10 flex flex-col md:flex-row gap-5 px-4 w-full max-w-2xl"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        {/* Guest card */}
        <motion.button
          id="welcome-guest-btn"
          className="flex-1 text-left rounded-2xl cursor-pointer group"
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.10)",
            backdropFilter: "blur(16px)",
            padding: "2rem",
          }}
          onClick={handleGuest}
          whileHover={{ scale: 1.03, borderColor: "rgba(255,255,255,0.2)" }}
          whileTap={{ scale: 0.97 }}
          onHoverStart={() => setHoveredCard("guest")}
          onHoverEnd={() => setHoveredCard(null)}
        >
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center mb-5">
            <Play className="w-6 h-6 text-white fill-white" />
          </div>
          <h2 className="font-display text-xl font-bold text-white mb-2">Continue as Guest</h2>
          <p className="text-netflix-muted text-sm leading-relaxed mb-5">
            Jump straight in. Browse trending movies from Hollywood and Bollywood.
            Your taste gets learned as you explore.
          </p>
          <div className="flex items-center text-netflix-red text-sm font-semibold">
            Start browsing{" "}
            <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
          </div>
        </motion.button>

        {/* Register card */}
        <motion.button
          id="welcome-register-btn"
          className="flex-1 text-left rounded-2xl cursor-pointer group"
          style={{
            background: "rgba(229,9,20,0.07)",
            border: "1px solid rgba(229,9,20,0.25)",
            backdropFilter: "blur(16px)",
            padding: "2rem",
          }}
          onClick={handleRegister}
          whileHover={{ scale: 1.03, borderColor: "rgba(229,9,20,0.5)" }}
          whileTap={{ scale: 0.97 }}
          onHoverStart={() => setHoveredCard("register")}
          onHoverEnd={() => setHoveredCard(null)}
        >
          <div className="w-12 h-12 rounded-full bg-netflix-red/20 flex items-center justify-center mb-5">
            <UserPlus className="w-6 h-6 text-netflix-red" />
          </div>
          <h2 className="font-display text-xl font-bold text-white mb-2">Create Account</h2>
          <p className="text-netflix-muted text-sm leading-relaxed mb-5">
            Tell us your taste upfront. Pick your vibe — Hollywood, Bollywood, or both —
            and 3 movies you love. Get personalized recommendations instantly.
          </p>
          <div className="flex items-center text-netflix-red text-sm font-semibold">
            Get personalized picks{" "}
            <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
          </div>
        </motion.button>
      </motion.div>

      {/* ── Footer tagline ─────────────────────────────────────────── */}
      <motion.p
        className="relative z-10 mt-10 text-netflix-muted text-xs"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.9 }}
      >
        Powered by hybrid AI · Content-Based + Collaborative Filtering
      </motion.p>
    </div>
  );
};

export default Welcome;
