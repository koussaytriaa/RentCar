import { Star } from "lucide-react";

const TAILLES = { sm: "size-3.5", md: "size-4", lg: "size-5" };

// Note affichée en étoiles (arrondie à l'étoile la plus proche). Les lecteurs d'écran
// lisent « Note : 4,3 sur 5 » au lieu de cinq icônes.
export default function Stars({ note, size = "md", className = "" }) {
  const pleines = Math.round(note);
  return (
    <span
      role="img"
      aria-label={`Note : ${note.toLocaleString("fr-FR")} sur 5`}
      className={`inline-flex items-center gap-0.5 ${className}`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden="true"
          className={`${TAILLES[size]} ${i <= pleines ? "fill-accent text-accent" : "fill-transparent text-ink/25"}`}
        />
      ))}
    </span>
  );
}

// « ★★★★☆ 4,3 (12 avis) » ou « Pas encore d'avis ».
export function NoteMoyenne({ avis, size = "sm", className = "" }) {
  if (!avis?.nombre) return <span className={`text-sm text-muted ${className}`}>Pas encore d'avis</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${className}`}>
      <Stars note={avis.moyenne} size={size} />
      <span aria-hidden="true" className="font-semibold tabular-nums">{avis.moyenne.toLocaleString("fr-FR")}</span>
      <span className="text-muted">({avis.nombre} avis)</span>
    </span>
  );
}
