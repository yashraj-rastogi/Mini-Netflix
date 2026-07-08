/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Poppins'", "system-ui", "sans-serif"],
        display: ["'Montserrat'", "sans-serif"],
      },
      colors: {
        netflix: {
          red: "#E50914",
          darkred: "#B20710",
          black: "#141414",
          dark: "#181818",
          card: "#2F2F2F",
          muted: "#808080",
          light: "#E5E5E5",
        },
      },
      backgroundImage: {
        "hero-gradient": "linear-gradient(to right, rgba(20,20,20,0.95) 30%, transparent 100%)",
        "card-gradient": "linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 60%)",
        "bottom-fade": "linear-gradient(to top, #141414 0%, transparent 100%)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        fadeInUp: {
          "0%": { opacity: 0, transform: "translateY(20px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.8s infinite linear",
        "fade-in-up": "fadeInUp 0.5s ease forwards",
      },
    },
  },
  plugins: [],
};
