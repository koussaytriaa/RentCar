import { createContext } from "react";

// { user, login(session), logout() } fourni par components/AuthProvider.jsx
export const AuthContext = createContext(null);
