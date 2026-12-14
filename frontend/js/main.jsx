import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./AuthContext.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import "../css/tailwind.css";
import "../css/style.css";
import "../css/details.css";
import "../css/hotels.css";
import "../css/admin-theme.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ErrorBoundary><AuthProvider><App /></AuthProvider></ErrorBoundary>
    </BrowserRouter>
  </React.StrictMode>,
);
