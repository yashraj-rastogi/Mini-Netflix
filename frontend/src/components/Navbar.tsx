import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, User, LogOut } from "lucide-react";
import { motion } from "framer-motion";
import { useUser } from "../context/UserContext";
import IndustryToggle from "./IndustryToggle";

const Navbar: React.FC = () => {
  const { user, isGuest, logout } = useUser();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery("");
    }
  };

  return (
    <motion.nav
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        scrolled ? "bg-netflix-black/95 backdrop-blur-sm shadow-lg" : "bg-transparent"
      }`}
      initial={{ y: -60 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex items-center justify-between px-12 py-4">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 flex-shrink-0" aria-label="Mini Netflix Home">
          <span className="font-display font-black tracking-tight" style={{ fontSize: "1.5rem" }}>
            <span className="text-netflix-red">Mini</span>
            <span className="text-white"> Netflix</span>
          </span>
        </Link>

        {/* Nav links (desktop) */}
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-netflix-muted">
          <Link to="/" className="hover:text-white transition">Home</Link>
          <Link to="/search" className="hover:text-white transition">Browse</Link>
          <Link to="/library" className="hover:text-white transition">My Library</Link>
        </div>

        {/* Industry toggle — center */}
        <div className="hidden md:block">
          <IndustryToggle />
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-4">
          {/* Search */}
          {searchOpen ? (
            <form onSubmit={handleSearch} className="flex items-center">
              <motion.input
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 220, opacity: 1 }}
                type="text"
                id="navbar-search"
                placeholder="Titles, genres, cast…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onBlur={() => !searchQuery && setSearchOpen(false)}
                autoFocus
                className="bg-transparent border-b border-white/40 text-white text-sm px-2 py-1 outline-none placeholder:text-netflix-muted"
              />
            </form>
          ) : (
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
              className="text-netflix-muted hover:text-white transition"
            >
              <Search className="w-5 h-5" />
            </button>
          )}

          {/* User & Logout */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-netflix-red flex items-center justify-center">
                <User className="w-4 h-4 text-white" />
              </div>
              <span className="text-netflix-light text-sm hidden md:block">
                {isGuest ? "Guest" : user?.display_name}
              </span>
            </div>
            
            <button
              onClick={() => { logout(); navigate("/welcome"); }}
              className="p-1.5 rounded-full hover:bg-white/10 text-netflix-muted hover:text-white transition"
              title="Sign Out"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.nav>
  );
};

export default Navbar;
