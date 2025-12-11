import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Login from "./Login";
import AICopywritingTool9 from "./AICopywritingTool9";
import HistoryPage from "./HistoryPage";

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true); // NEW

  // Check localStorage on page refresh
  useEffect(() => {
    const auth = localStorage.getItem("isAuthenticated");
    if (auth === "true") {
      setIsAuthenticated(true);
    }
    setLoading(false); // ✅ Only after check is done
  }, []);

  if (loading) {
    return <div>Loading...</div>; // Optional loading screen/spinner
  }

  return (
    <Router>
      <Routes>
        <Route
          path="/"
          element={
            isAuthenticated ? (
              <AICopywritingTool9 setIsAuthenticated={setIsAuthenticated} />
            ) : (
              <Navigate to="/login" />
            )
          }
        />
        <Route
          path="/login"
          element={<Login setIsAuthenticated={setIsAuthenticated} />}
        />

        <Route path="/" element={<AICopywritingTool9 />} />
        <Route path="/history" element={<HistoryPage />} />
        </Routes>
    </Router>
  );
}
