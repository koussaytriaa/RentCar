import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeContext } from "../ThemeContext";
import { getPreference, savePreference } from "../lib/api";

export default function ThemeProvider({ children }) {
  const [sombre, setSombre] = useState(() => getPreference("theme") !== "clair");

  // Synchronisation avec l'extérieur : classe "dark" sur <html>, couleur de la barre du navigateur.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", sombre);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", sombre ? "#020617" : "#eef1f5");
    savePreference("theme", sombre ? "sombre" : "clair");
  }, [sombre]);

  const basculer = useCallback(() => setSombre((s) => !s), []);
  const value = useMemo(() => ({ sombre, basculer }), [sombre, basculer]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
