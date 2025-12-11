import React, { useEffect, useState } from "react";
import { loadHistory, clearHistory } from "./utils/history";
import { useNavigate } from "react-router-dom";

const HistoryPage = () => {
  const [history, setHistory] = useState([]);
  const [copyMessage, setCopyMessage] = useState("");
  const navigate = useNavigate(); // <-- required for back button

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const handleClear = () => {
    clearHistory();
    setHistory([]);
  };

  const copyHistoryItem = (headline, body) => {
    const content = `${headline}\n\n${body}`.trim();
    navigator.clipboard.writeText(content).then(() => {
      setCopyMessage("Copied to clipboard!");
      setTimeout(() => setCopyMessage(""), 2000);
    });
  };

  return (
    <div style={{ padding: "2rem", color: "white" }}>
      {/* 🔙 Back Button */}
      <button
        onClick={() => navigate("/")}
        style={{
          padding: "0.5rem 1rem",
          marginBottom: "1.5rem",
          borderRadius: "6px",
        //   background: "rgba(255,255,255,0.15)",
          background: "#4b9eff",
          backdropFilter: "blur(6px)",
          border: "1px solid rgba(255,255,255,0.3)",
          cursor: "pointer",
          color: "white",
          fontWeight: "bold"
        }}
      >
        ⬅ Back
      </button>

      <h1 style={{ fontSize: "2rem", fontWeight: "bold" }}>History</h1>
      <p>Stored for 15 minutes or until cleared manually.</p>
      <br />

      <button
        onClick={handleClear}
        style={{
          padding: "0.6rem 1rem",
          marginBottom: "1.5rem",
          borderRadius: "6px",
          background: "red",
          border: "none",
          cursor: "pointer",
          color: "white",
          fontWeight: "bold"
        }}
      >
        Clear History
      </button>

      {/* Toast Notification */}
      {copyMessage && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            background: "rgba(0, 255, 0, 0.15)",
            color: "#9dff9d",
            padding: "0.75rem 1.25rem",
            borderRadius: "8px",
            fontSize: "0.9rem",
            fontWeight: "600",
            border: "1px solid rgba(0,255,0,0.3)",
            backdropFilter: "blur(6px)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.3)",
            zIndex: 9999,
            animation: "fadeInOut 2s ease"
          }}
        >
          {copyMessage}
        </div>
      )}

      {history.length === 0 ? (
        <p>No history available.</p>
      ) : (
        history.map((item, index) => (
          <div
            key={index}
            style={{
              background: "rgba(255,255,255,0.1)",
              padding: "1rem",
              marginBottom: "1rem",
              borderRadius: "8px"
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}
            >
              <strong>
                {item.type} — {item.headline}
                <span style={{ opacity: 0.7 }}> ({item.tone})</span>
              </strong>

              <button
                className="btn-copy"
                onClick={() => copyHistoryItem(item.headline, item.body)}
                style={{
                  padding: "0.3rem 0.7rem",
                  borderRadius: "6px",
                  border: "1px solid rgba(255,255,255,0.5)",
                  background: "transparent",
                  color: "white",
                  cursor: "pointer",
                  fontSize: "0.8rem",
                  fontWeight: 600
                }}
              >
                Copy
              </button>
            </div>

            <pre style={{ whiteSpace: "pre-wrap", marginTop: "0.6rem" }}>
              {item.body}
            </pre>

            <div
              style={{
                marginTop: "0.4rem",
                opacity: 0.6,
                fontSize: "0.8rem"
              }}
            >
              Saved at: {new Date(item.timestamp).toLocaleTimeString()}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default HistoryPage;
