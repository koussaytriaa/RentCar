import { Navigate, useLocation } from "react-router-dom";
import AnimatedBackground from "../components/layout/AnimatedBackground";
import LoginForm from "../components/forms/LoginForm";
import Card from "../components/ui/Card";
import useAuth from "../hooks/useAuth";
import { apiRequest } from "../lib/api";
import { homeFor } from "../lib/constants";
import { wrap } from "../styles";
import authBg from "../assets/auth.webp";

// Page demandée avant la redirection vers /login, si elle convient au rôle.
function destination(from, role) {
  const path = from?.pathname;
  if (!path || path === "/login" || path === "/inscription") return homeFor(role);
  if (path.startsWith("/voitures/") || path === "/accueil") return role === "client" ? path + (from.search || "") : homeFor(role);
  return path;
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();

  // Connecté (déjà, ou à l'instant) : retour à la page demandée avant la connexion.
  // Une seule redirection, ici : un navigate() en plus serait écrasé par celle-ci.
  if (user) return <Navigate to={destination(location.state?.from, user.role)} replace />;

  async function handleLogin(credentials) {
    const session = await apiRequest("/auth/login", { method: "POST", body: credentials });
    login(session);
  }

  return (
    <div className="dark relative min-h-svh text-ink">
      <AnimatedBackground image={authBg} imagePosition="70% 50%" />
      <div className={`${wrap} flex min-h-svh items-center pt-24 pb-16`}>
        <div className="w-full max-w-md">
          <h1 className="font-stretch-expanded text-4xl font-extrabold tracking-tight sm:text-5xl">Bon retour.</h1>
          <p className="mt-3 text-lg text-ink/75">Connectez-vous pour suivre vos réservations ou gérer votre flotte.</p>
          <Card className="mt-8 p-6 sm:p-8">
            <LoginForm onSubmit={handleLogin} />
          </Card>
        </div>
      </div>
    </div>
  );
}
