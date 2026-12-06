import { Eye, EyeOff } from "lucide-react";

// Bouton "afficher / masquer" placé dans un champ mot de passe (prop trailing de Input).
export default function PasswordToggle({ visible, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
      aria-pressed={visible}
      className="grid size-11 place-items-center rounded-lg text-muted transition-colors hover:text-ink"
    >
      {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
    </button>
  );
}
