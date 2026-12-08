import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, KeyRound } from "lucide-react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import PasswordToggle from "./PasswordToggle";
import useToggle from "../../hooks/useToggle";
import { messageErreur } from "../../styles";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\+?[0-9 ]{8,20}$/;

const TYPES = [
  { value: "client", titre: "Je veux louer", texte: "Comparer et réserver des voitures", Icon: KeyRound },
  { value: "agence", titre: "Je suis une agence", texte: "Publier et gérer ma flotte", Icon: Building2 },
];

function validate(d) {
  const errors = {};
  if (d.nom.trim().length < 2) errors.nom = "Le nom doit contenir au moins 2 caractères.";
  if (!EMAIL_REGEX.test(d.email.trim())) errors.email = "Cette adresse e-mail n'est pas valide.";
  if (d.telephone.trim() && !PHONE_REGEX.test(d.telephone.trim()))
    errors.telephone = "Chiffres et espaces uniquement, 8 au minimum (ex. +216 00 000 000).";
  if (d.role === "agence" && !d.telephone.trim())
    errors.telephone = "Les clients ont besoin d'un numéro pour joindre votre agence.";
  if (d.password.length < 6) errors.password = "6 caractères minimum.";
  // bcrypt ne lit que 72 octets : une lettre accentuée en compte deux.
  else if (new TextEncoder().encode(d.password).length > 72)
    errors.password = "Trop long : 72 caractères maximum (une lettre accentuée compte pour deux).";
  if (d.confirmation !== d.password) errors.confirmation = "Les deux mots de passe sont différents.";
  return errors;
}

export default function SignupForm({ onSubmit }) {
  const [data, setData] = useState({
    role: "client",
    nom: "",
    email: "",
    telephone: "",
    password: "",
    confirmation: "",
  });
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
      await onSubmit({
        role: data.role,
        nom: data.nom.trim(),
        email: data.email.trim(),
        telephone: data.telephone.trim(),
        password: data.password,
      });
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  const estAgence = data.role === "agence";

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink/90">Type de compte</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TYPES.map(({ value, titre, texte, Icon }) => (
            <label
              key={value}
              className="flex cursor-pointer gap-3 rounded-xl border border-ink/15 bg-surface/50 p-4 transition-[border-color,background-color] duration-150 hover:border-ink/30 has-checked:border-accent has-checked:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="role"
                value={value}
                checked={data.role === value}
                onChange={update}
                className="sr-only"
              />
              <Icon className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden="true" />
              <span>
                <span className="block font-semibold">{titre}</span>
                <span className="block text-sm text-muted">{texte}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <Input
        label={estAgence ? "Nom de l'agence" : "Nom complet"}
        name="nom"
        autoComplete={estAgence ? "organization" : "name"}
        value={data.nom}
        onChange={update}
        error={errors.nom}
      />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
          label={estAgence ? "Téléphone" : "Téléphone (facultatif)"}
          name="telephone"
          type="tel"
          autoComplete="tel"
          value={data.telephone}
          onChange={update}
          error={errors.telephone}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Input
          label="Mot de passe"
          name="password"
          type={voirMdp ? "text" : "password"}
          autoComplete="new-password"
          value={data.password}
          onChange={update}
          error={errors.password}
          hint="6 caractères minimum"
          trailing={<PasswordToggle visible={voirMdp} onToggle={basculerMdp} />}
        />
        <Input
          label="Confirmation"
          name="confirmation"
          type={voirMdp ? "text" : "password"}
          autoComplete="new-password"
          value={data.confirmation}
          onChange={update}
          error={errors.confirmation}
        />
      </div>

      {serverError && (
        <p role="alert" className={messageErreur}>
          {serverError}
        </p>
      )}

      <Button type="submit" size="lg" loading={submitting} className="w-full">
        {submitting ? "Création…" : estAgence ? "Créer mon espace agence" : "Créer mon compte"}
      </Button>

      <p className="text-center text-sm text-muted">
        Déjà inscrit ?{" "}
        <Link to="/login" className="font-semibold text-accent-ink underline-offset-4 hover:underline">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
