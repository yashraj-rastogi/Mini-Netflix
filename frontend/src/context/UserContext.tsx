import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { User, Industry } from "../types";
import { registerUser, recordInteraction } from "../api/client";

interface UserContextValue {
  user: User | null;
  isGuest: boolean;
  industry: Industry;
  setIndustry: (i: Industry) => void;
  login: (displayName: string, preferredIndustry: Industry, likedMovies: string[]) => Promise<void>;
  continueAsGuest: () => void;
  selectExistingUser: (existingUser: User) => void;
  logout: () => void;
  likeMovie: (movieId: string) => Promise<void>;
  watchMovie: (movieId: string) => Promise<void>;
  addToWatchlist: (movieId: string) => Promise<void>;
  hasLiked: (movieId: string) => boolean;
  hasWatched: (movieId: string) => boolean;
  hasWatchlisted: (movieId: string) => boolean;
}

const UserContext = createContext<UserContextValue | null>(null);

const STORAGE_KEY = "mn_user";

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [industry, setIndustry] = useState<Industry>(() => {
    // Restore industry preference from persisted user on load
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const u = JSON.parse(stored);
        return (u.preferred_industry as Industry) || "all";
      }
    } catch {}
    return "all";
  });

  // Persist user to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [user]);

  const isGuest = !user || user.user_type === "guest";

  const login = useCallback(async (displayName: string, preferredIndustry: Industry, likedMovies: string[]) => {
    const newUser = await registerUser({ display_name: displayName, preferred_industry: preferredIndustry, liked_movies: likedMovies });
    setUser(newUser);
    setIndustry(newUser.preferred_industry as Industry);
  }, []);

  const continueAsGuest = useCallback(() => {
    const guestUser: User = {
      user_id: `guest_${Date.now()}`,
      display_name: "Guest",
      user_type: "guest",
      preferred_industry: "all",
      watch_history: [],
      liked_movies: [],
      watchlist: [],
    };
    setUser(guestUser);
  }, []);

  const selectExistingUser = useCallback((existingUser: User) => {
    setUser(existingUser);
    setIndustry(existingUser.preferred_industry as Industry);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const likeMovie = useCallback(async (movieId: string) => {
    if (!user) return;
    setUser(prev => {
      if (!prev) return prev;
      const liked = prev.liked_movies.includes(movieId)
        ? prev.liked_movies.filter(id => id !== movieId)
        : [...prev.liked_movies, movieId];
      return { ...prev, liked_movies: liked };
    });
    if (!isGuest) {
      await recordInteraction(user.user_id, movieId, "like").catch(() => {});
    }
  }, [user, isGuest]);

  const watchMovie = useCallback(async (movieId: string) => {
    if (!user) return;
    setUser(prev => {
      if (!prev) return prev;
      const history = prev.watch_history.includes(movieId)
        ? prev.watch_history
        : [...prev.watch_history, movieId];
      // Auto-remove from watchlist when movie is watched
      const watchlist = prev.watchlist ? prev.watchlist.filter(id => id !== movieId) : [];
      return { ...prev, watch_history: history, watchlist };
    });
    if (!isGuest) {
      await recordInteraction(user.user_id, movieId, "watch").catch(() => {});
    }
  }, [user, isGuest]);

  const addToWatchlist = useCallback(async (movieId: string) => {
    if (!user) return;
    setUser(prev => {
      if (!prev) return prev;
      const watchlist = prev.watchlist ? (
        prev.watchlist.includes(movieId)
          ? prev.watchlist.filter(id => id !== movieId)
          : [...prev.watchlist, movieId]
      ) : [movieId];
      return { ...prev, watchlist };
    });
    if (!isGuest) {
      await recordInteraction(user.user_id, movieId, "watchlist").catch(() => {});
    }
  }, [user, isGuest]);

  const hasLiked = useCallback((movieId: string) => {
    return user?.liked_movies.includes(movieId) ?? false;
  }, [user]);

  const hasWatched = useCallback((movieId: string) => {
    return user?.watch_history.includes(movieId) ?? false;
  }, [user]);

  const hasWatchlisted = useCallback((movieId: string) => {
    return user?.watchlist?.includes(movieId) ?? false;
  }, [user]);

  return (
    <UserContext.Provider value={{
      user, isGuest, industry, setIndustry,
      login, continueAsGuest, selectExistingUser, logout,
      likeMovie, watchMovie, addToWatchlist, hasLiked, hasWatched, hasWatchlisted,
    }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextValue => {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used within <UserProvider>");
  return ctx;
};
