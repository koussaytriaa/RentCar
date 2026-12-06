import { useState } from "react";
import { Link } from "react-router-dom";
import Input from "../ui/Input";
import Button from "../ui/Button";
import PasswordToggle from "./PasswordToggle";
import useToggle from "../../hooks/useToggle";
import { messageErreur } from "../../styles";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Comptes du seed, affichés seulement en développement (npm run dev).
const DEMO = [
  { label: "Client", email: "yasmine@rentcar.test", password: "Client123!" },
  { label: "Agence", email: "atlas@rentcar.test", password: "Agence123!" },
  { label: "Admin", email: "admin@rentcar.test", password: "Admin123!" },
];

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = "Saisissez votre adresse e-mail.";
  else if (!EMAIL_REGEX.test(email.trim())) errors.email = "Cette adresse e-mail n'est pas valide.";
  if (!password) errors.password = "Saisissez votre mot de passe.";
  return errors;
}

// Le formulaire collecte et valide ; la page appelle l'API et redirige.
export default function LoginForm({ onSubmit }) {
  const [data, setData] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [voirMdp, basculerMdp] = useToggle(false);

  const update = (e) => {
    const { name, value } = e.target;
    setData((d) => ({ ...d, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length) return;

    setServerError("");
    setSubmitting(true);
    try {
      await onSubmit({ email: data.email.trim(), password: data.password });
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <Input
        label="Adresse e-mail"
        name="email"
        type="email"
        autoComplete="email"
        value={data.email}
        onChange={update}
        error={errors.email}
      />
      <Input
        label="Mot de passe"
        name="password"
        type={voirMdp ? "text" : "password"}
        autoComplete="current-password"
        value={data.password}
        onChange={update}
        error={errors.password}
        trailing={<PasswordToggle visible={voirMdp} onToggle={basculerMdp} />}
      />

      {serverError && (
        <p role="alert" className={messageErreur}>
          {serverError}
        </p>
      )}

      <Button type="submit" size="lg" loading={submitting} className="w-full">
        {submitting ? "Connexion…" : "Se connecter"}
      </Button>

      <p className="text-center text-sm text-muted">
        Pas encore de compte ?{" "}
        <Link to="/inscription" className="font-semibold text-accent-ink underline-offset-4 hover:underline">
          Créer un compte
        </Link>
      </p>

      {import.meta.env.DEV && (
        <details className="rounded-xl border border-dashed border-ink/15 px-4 py-3 text-sm">
          <summary className="cursor-pointer py-1 font-medium text-muted">Comptes de démonstration</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <Button
                key={d.email}
                variant="secondary"
                size="sm"
                onClick={() => {
                  setData({ email: d.email, password: d.password });
                  setErrors({});
                }}
              >
                Remplir : {d.label}
              </Button>
            ))}
          </div>
        </details>
      )}
    </form>
  );
}
