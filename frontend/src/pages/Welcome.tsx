import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Play, UserPlus, ChevronRight } from "lucide-react";
import { useUser } from "../context/UserContext";
import { getRegisteredUsers } from "../api/client";
import type { User } from "../types";

const Welcome: React.FC = () => {
  const { continueAsGuest, selectExistingUser } = useUser();
  const navigate = useNavigate();
  const [_hoveredCard, setHoveredCard] = useState<"guest" | "register" | null>(null);
  const [existingUsers, setExistingUsers] = useState<User[]>([]);
  const [showProfileSelector, setShowProfileSelector] = useState(false);

  // ── Mouse parallax state ─────────────────────────────────────────
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getRegisteredUsers()
      .then(setExistingUsers)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Normalise to [-1, 1]
      setMouse({
        x: (e.clientX / w - 0.5) * 2,
        y: (e.clientY / h - 0.5) * 2,
      });
    };
    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  // Parallax offset — moves up to ±18px on each axis
  const parallaxX = mouse.x * 18;
  const parallaxY = mouse.y * 18;

  const handleGuest = () => {
    continueAsGuest();
    navigate("/");
  };

  const handleRegister = () => {
    navigate("/onboarding");
  };

  if (showProfileSelector) {
    return (
      <div className="min-h-screen bg-netflix-black flex flex-col items-center justify-center relative overflow-hidden">
        {/* Background image & overlays */}
        <div className="absolute inset-0 z-0">
          <img
            src="/poster-wall.jpg"
            alt=""
            role="presentation"
            className="w-full h-full object-cover object-center"
            style={{ opacity: 0.15 }}
          />
        </div>
        <div
          className="absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0.9) 100%)",
          }}
        />

        <motion.div
          className="relative z-10 text-center"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <h1 className="font-display text-4xl md:text-5xl font-black text-white mb-10 tracking-wide">
            Who's watching?
          </h1>

          <div className="flex flex-wrap justify-center gap-8 mb-12 max-w-3xl px-6">
            {existingUsers.map((u, i) => {
              const bgColors = ["bg-blue-600", "bg-red-600", "bg-green-600", "bg-yellow-600", "bg-purple-600"];
              const colorClass = bgColors[i % bgColors.length];

              return (
                <motion.button
                  key={u.user_id}
                  onClick={() => {
                    selectExistingUser(u);
                    navigate("/");
                  }}
                  className="flex flex-col items-center group cursor-pointer"
                  whileHover={{ y: -8 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  <div
                    className={`w-28 h-28 md:w-32 md:h-32 rounded-md ${colorClass} flex items-center justify-center
                               border-2 border-transparent group-hover:border-white transition-all duration-200 shadow-lg`}
                  >
                    <span className="text-white text-5xl font-display font-bold">
                      {u.display_name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <span className="mt-4 text-netflix-muted group-hover:text-white text-base font-medium transition-colors">
                    {u.display_name}
                  </span>
                  <span className="text-[10px] text-netflix-muted opacity-60">
                    {u.preferred_industry === "all" ? "All Vibe" : u.preferred_industry === "bollywood" ? "Bollywood" : "Hollywood"}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <button
            onClick={() => setShowProfileSelector(false)}
            className="px-6 py-2 border border-netflix-muted text-netflix-muted hover:border-white hover:text-white transition font-medium tracking-wide uppercase text-sm rounded-md"
          >
            Cancel
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden"
    >

      {/* ── Poster wall — Ken Burns + mouse parallax ───────────────── */}
      <motion.div
        className="absolute z-0"
        style={{
          // Slightly oversized so scale + parallax never reveals edges
          inset: "-40px",
        }}
        // Ken Burns: slow zoom-in + gentle drift, loops forever
        animate={{
          scale: [1, 1.07, 1.03, 1],
          x: [0, -12, 8, 0],
          y: [0, -8, 6, 0],
        }}
        transition={{
          duration: 24,
          ease: "easeInOut",
          repeat: Infinity,
          repeatType: "loop",
        }}
      >
        {/* Mouse parallax wrapper — immediate, spring-smooth */}
        <motion.div
          className="w-full h-full"
          animate={{ x: parallaxX, y: parallaxY }}
          transition={{ type: "spring", stiffness: 60, damping: 20, mass: 0.8 }}
        >
          <img
            src="/poster-wall.jpg"
            alt=""
            role="presentation"
            className="w-full h-full object-cover object-center"
            style={{ opacity: 0.28 }}
          />
        </motion.div>
      </motion.div>

      {/* ── Netflix-red breathing glow behind the cards ────────────── */}
      <motion.div
        className="absolute z-0 rounded-full pointer-events-none"
        style={{
          width: "700px",
          height: "700px",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          background:
            "radial-gradient(circle, rgba(229,9,20,0.18) 0%, rgba(229,9,20,0.04) 55%, transparent 75%)",
          filter: "blur(40px)",
        }}
        animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* ── Colour overlays ─────────────────────────────────────────── */}
      {/* Dark vignette from all edges */}
      <div
        className="absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.78) 100%)",
        }}
      />
      {/* Bottom-to-top fade */}
      <div
        className="absolute bottom-0 left-0 right-0 h-64 z-0"
        style={{ background: "linear-gradient(to top, #141414 10%, transparent 100%)" }}
      />
      {/* Top fade */}
      <div
        className="absolute top-0 left-0 right-0 h-32 z-0"
        style={{ background: "linear-gradient(to bottom, #141414 0%, transparent 100%)" }}
      />

      {/* ── Logo ────────────────────────────────────────────────────── */}
      <motion.div
        className="relative z-10 text-center mb-14"
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
      >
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

      {/* ── Cards ───────────────────────────────────────────────────── */}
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

      {/* ── Existing User Profile Link ────────────────────────────── */}
      {existingUsers.length > 0 && (
        <motion.button
          onClick={() => setShowProfileSelector(true)}
          className="relative z-10 mt-6 text-netflix-red hover:text-white font-semibold transition text-sm flex items-center gap-1.5 cursor-pointer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <span>Already have an account? Sign In</span>
          <ChevronRight className="w-4 h-4" />
        </motion.button>
      )}

      {/* ── Footer tagline ───────────────────────────────────────────── */}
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
