import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { UserProvider, useUser } from "./context/UserContext";
import Welcome from "./pages/Welcome";
import Onboarding from "./pages/Onboarding";
import Home from "./pages/Home";
import Search from "./pages/Search";
import Library from "./pages/Library";

// Guard: redirect to /welcome if user is not set
const RequireUser: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useUser();
  if (!user) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
};

const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/welcome" element={<Welcome />} />
    <Route path="/onboarding" element={<Onboarding />} />
    <Route
      path="/"
      element={
        <RequireUser>
          <Home />
        </RequireUser>
      }
    />
    <Route
      path="/search"
      element={
        <RequireUser>
          <Search />
        </RequireUser>
      }
    />
    <Route
      path="/library"
      element={
        <RequireUser>
          <Library />
        </RequireUser>
      }
    />
    {/* Catch-all */}
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

const App: React.FC = () => (
  <BrowserRouter>
    <UserProvider>
      <AppRoutes />
    </UserProvider>
  </BrowserRouter>
);

export default App;
