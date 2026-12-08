import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import "./index.css";
import "./lib/gsap";
import App from "./App.jsx";
import ThemeProvider from "./components/ThemeProvider";
import AuthProvider from "./components/AuthProvider";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <App />
          {/* Messages courts après une action (« Réservation confirmée »). Couleurs du thème. */}
          <Toaster
            position="bottom-right"
            toastOptions={{
              duration: 4000,
              className: "!rounded-xl !border !border-ink/10 !bg-surface !text-ink !shadow-xl !text-sm",
              success: { iconTheme: { primary: "var(--ok)", secondary: "var(--surface)" } },
              error: { iconTheme: { primary: "var(--danger)", secondary: "var(--surface)" }, duration: 6000 },
            }}
          />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
