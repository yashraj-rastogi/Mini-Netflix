import React from "react";
import { motion } from "framer-motion";
import type { Industry } from "../types";
import { useUser } from "../context/UserContext";

const OPTIONS: { label: string; value: Industry }[] = [
  { label: "All", value: "all" },
  { label: "🎬 Hollywood", value: "hollywood" },
  { label: "🎭 Bollywood", value: "bollywood" },
];

const IndustryToggle: React.FC = () => {
  const { industry, setIndustry } = useUser();

  return (
    <div
      className="flex items-center gap-1 p-1 rounded-full bg-white/10 backdrop-blur-md border border-white/10"
      role="group"
      aria-label="Industry filter"
    >
      {OPTIONS.map(opt => (
        <button
          key={opt.value}
          id={`industry-toggle-${opt.value}`}
          onClick={() => setIndustry(opt.value)}
          className="relative px-4 py-1.5 text-sm font-medium rounded-full transition-colors duration-200
                     focus:outline-none focus-visible:ring-2 focus-visible:ring-netflix-red"
          aria-pressed={industry === opt.value}
        >
          {industry === opt.value && (
            <motion.div
              layoutId="industry-pill"
              className="absolute inset-0 rounded-full bg-netflix-red"
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
            />
          )}
          <span className={`relative z-10 ${industry === opt.value ? "text-white" : "text-netflix-muted hover:text-white"}`}>
            {opt.label}
          </span>
        </button>
      ))}
    </div>
  );
};

export default IndustryToggle;
