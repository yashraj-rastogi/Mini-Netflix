# Mini Netflix — User Flows

---

## Flow 1: First-Time Landing & Onboarding (Dual Paths)

```
                       Landing on Welcome Page
                                  │
         ┌────────────────────────┴────────────────────────┐
         ▼                                                 ▼
 [ Continue as Guest ]                             [ Create Account ]
         │                                                 │
         ▼                                                 ▼
Lands directly on Homepage                         Show Active Profiling Screen:
         │                                         1. Choose industry (HW / BW / Both)
         ▼                                         2. Select 3 starting favorite movies
Reads Global Popularity Fallback                   (e.g., from a grid of 10 popular hits)
- "Trending Now" & "Top Rated"                             │
- Manual industry toggle available                         ▼
         │                                         Saves selections to new User Profile
         ▼                                                 │
Personalizes *after* user likes                            ▼
their first movie.                                 Lands on Homepage with pre-populated
                                                   "For You" personalized row active.
```

**Design note:** The dual path elegantly addresses the cold-start problem. Guest mode uses demographic (popularity-based) fallbacks, while Account mode uses active profiling to immediately feed content-based recommendations on their first view.

---

## Flow 2: Browsing & Discovery

```
Homepage
   │
   ▼
User scrolls horizontally through a genre carousel
   │
   ▼
Hovers over a poster → card scales up, shows quick synopsis + genre tags
   │
   ▼
Clicks poster
   │
   ▼
Navigates to Movie Detail Page
```

---

## Flow 3: Movie Detail → Similar Movies (Content-Based Path)

```
Movie Detail Page loads
   │
   ├─► Calls GET /movies/{movie_id}     → renders title, cast, overview, backdrop
   │
   └─► Calls GET /recommend/{movie_id}  → renders "More Like This" row
              │
              ▼
       User clicks a recommended movie
              │
              ▼
       Repeats Flow 3 (new detail page)
```

This is the core "rabbit hole" loop — the one most likely to be demoed live, since it visibly shows the content-based model working in real time as the user clicks from movie to movie.

---

## Flow 4: Like/Watch Interaction → Personalized Recommendations (Collaborative Path)

```
User clicks "Like" or "Mark as Watched" on a movie
   │
   ▼
Frontend calls POST /users/{id}/interactions
   │
   ▼
Backend updates liked_movies / watch_history for that user
   │
   ▼
User navigates to "For You" section
   │
   ▼
Frontend calls GET /recommend/user/{id}
   │
   ▼
Backend computes hybrid score using updated profile
   │
   ▼
"For You" row updates to reflect new preferences
```

**Demo tip:** liking 3–4 movies of a clear genre/industry pattern live during your presentation, then showing the "For You" row shift accordingly, is a much stronger proof-of-concept moment than any static screenshot.

---

## Flow 5: Search

```
User types in search bar
   │
   └─► Standard mode: GET /search?q=...&industry=...
            → direct title/keyword match against catalog
            
   (Future release: Natural language mode using Gemini API)
```

---

## Flow 6: Empty / Cold-Start States (don't skip this — evaluators notice)

| Scenario | Handling |
|---|---|
| New user, no likes/watch history yet | `/recommend/user/{id}` falls back to `/movies/trending` — never show a blank "For You" row |
| Movie has no MovieLens rating data (Bollywood-heavy case) | Hybrid score falls back to pure content-based score, per TRD §3.3 — recommendations still render, just via a different path |
| Search returns no results | Explicit empty state message, not a blank screen — small detail, but noticeable in a live demo |
