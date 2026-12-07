import Stars from "./ui/Stars";
import { formatDate } from "../lib/format";

// Liste des avis d'une voiture (affichage seul ; la page charge les données).
export default function ReviewList({ reviews }) {
  if (reviews.length === 0)
    return (
      <p className="mt-3 text-muted">
        Pas encore d'avis. Les clients peuvent noter la voiture une fois leur location terminée.
      </p>
    );

  return (
    <ul className="mt-4 space-y-3">
      {reviews.map((r) => (
        <li key={r._id} className="rounded-2xl border border-ink/10 bg-surface/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="font-semibold">{r.client?.nom || "Ancien client"}</p>
            <p className="text-sm text-muted">{formatDate(r.createdAt)}</p>
          </div>
          <Stars note={r.note} size="sm" className="mt-1.5" />
          {r.commentaire && <p className="mt-2 leading-relaxed whitespace-pre-line text-ink/85">{r.commentaire}</p>}
        </li>
      ))}
    </ul>
  );
}
