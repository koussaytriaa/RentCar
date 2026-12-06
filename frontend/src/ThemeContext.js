import { createContext } from "react";

// { sombre, basculer } fourni par components/ThemeProvider.jsx
export const ThemeContext = createContext({ sombre: true, basculer: () => {} });
