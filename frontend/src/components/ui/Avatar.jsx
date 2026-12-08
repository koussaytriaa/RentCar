import { BadgeCheck } from "lucide-react";
import { avatarUrl } from "../../lib/images";

const TAILLES = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-xl",
  xl: "size-28 text-3xl",
};

// Initiales : "Yasmine Ben Ali" → "YB".
const initiales = (nom = "") =>
  nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0].toUpperCase())
    .join("") || "?";

// Photo de profil, ou avatar par défaut (initiales sur fond ambre pâle) si aucune photo.
// `src` permet d'afficher un aperçu local (blob:) avant l'envoi.
export default function Avatar({ user, src, size = "md", className = "" }) {
  const url = src || avatarUrl(user?.photo);
  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent/15 font-bold text-accent-ink ring-1 ring-ink/10 ${TAILLES[size]} ${className}`}
    >
      {url ? (
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initiales(user?.nom)}</span>
      )}
    </span>
  );
}

// Petit badge « Vérifié » (identité contrôlée par l'administrateur).
// compact : l'icône seule (dans une ligne serrée), le mot reste lu par les lecteurs d'écran.
export function VerifiedBadge({ compact = false, className = "" }) {
  if (compact)
    return (
      <span className={`inline-flex text-info ${className}`} title="Profil vérifié">
        <BadgeCheck className="size-4" aria-hidden="true" />
        <span className="sr-only">Profil vérifié</span>
      </span>
    );
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold text-info ${className}`}>
      <BadgeCheck className="size-4" aria-hidden="true" />
      Vérifié
    </span>
  );
}
