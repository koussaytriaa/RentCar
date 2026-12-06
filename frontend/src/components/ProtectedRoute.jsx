import { Navigate, useLocation } from "react-router-dom";
import useAuth from "../hooks/useAuth";
import { homeFor } from "../lib/constants";

// Pas connecté → /login (en retenant la page demandée).
// Connecté avec un autre rôle → sa propre page d'accueil.
export default function ProtectedRoute({ children, role }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}
