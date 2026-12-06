import { Navigate } from "react-router-dom";
import AnimatedBackground from "../components/layout/AnimatedBackground";
import SignupForm from "../components/forms/SignupForm";
import Card from "../components/ui/Card";
import useAuth from "../hooks/useAuth";
import { apiRequest } from "../lib/api";
import { homeFor } from "../lib/constants";
import { wrap } from "../styles";
import authBg from "../assets/auth.webp";

export default function SignupPage() {
  const { user, login } = useAuth();

  // Après l'inscription, la garde envoie vers l'accueil du rôle.
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  async function handleSignup(payload) {
    const session = await apiRequest("/auth/signup", { method: "POST", body: payload });
    login(session);
  }

  return (
    <div className="dark relative min-h-svh text-ink">
      <AnimatedBackground image={authBg} imagePosition="70% 50%" />
      <div className={`${wrap} flex min-h-svh items-center pt-24 pb-16`}>
        <div className="w-full max-w-xl">
          <h1 className="font-stretch-expanded text-4xl font-extrabold tracking-tight sm:text-5xl">Créer un compte</h1>
          <p className="mt-3 text-lg text-ink/75">
            Gratuit pour les clients comme pour les agences. Les voitures publiées sont vérifiées avant leur mise en ligne.
          </p>
          <Card className="mt-8 p-6 sm:p-8">
            <SignupForm onSubmit={handleSignup} />
          </Card>
        </div>
      </div>
    </div>
  );
}
