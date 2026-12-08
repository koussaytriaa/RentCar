import { Inbox } from "lucide-react";

// État vide : dit ce qui manque et propose la prochaine action (pas seulement « rien ici »).
//   <EmptyState titre="Aucune réservation" texte="..." action={<Button to="/accueil">...</Button>} />
export default function EmptyState({ icon: Icon = Inbox, titre, texte, action, className = "" }) {
  return (
    <div className={`flex flex-col items-center px-6 py-12 text-center ${className}`}>
      <span className="grid size-12 place-items-center rounded-2xl bg-ink/5 text-muted">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 font-semibold">{titre}</p>
      {texte && <p className="mt-1 max-w-sm text-sm text-muted">{texte}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// Erreur de chargement avec un bouton « Réessayer ».
export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <p className="text-sm text-danger">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="h-10 rounded-xl border border-ink/15 px-4 text-sm font-semibold hover:bg-ink/5"
        >
          Réessayer
        </button>
      )}
    </div>
  );
}
