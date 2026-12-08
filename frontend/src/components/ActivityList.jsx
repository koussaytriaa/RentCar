import { CalendarCheck, CarFront, LogIn, MessageSquareWarning, Star, UserRound } from "lucide-react";
import { ROLE_LABELS } from "../lib/constants";
import { formatDateHeure, formatRelatif } from "../lib/format";

// Icône selon le domaine de l'action (« reservation.creee » → reservation).
const ICONES = {
  reservation: CalendarCheck,
  voiture: CarFront,
  avis: Star,
  reclamation: MessageSquareWarning,
  compte: UserRound,
  profil: UserRound,
};
const icone = (action) => (action === "compte.connexion" ? LogIn : ICONES[action.split(".")[0]] || UserRound);

// Lignes du journal d'activité : « Yasmine Ben Ali a réservé Clio 5 », il y a 2 h.
export default function ActivityList({ logs, compact = false }) {
  return (
    <ol className="divide-y divide-ink/5">
      {logs.map((log) => {
        const Icone = icone(log.action);
        return (
          <li key={log._id} className={`flex items-start gap-3 ${compact ? "py-3" : "px-5 py-3.5"}`}>
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-ink/5 text-muted">
              <Icone className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p>
                <span className="font-semibold">{log.nomActeur || "Utilisateur supprimé"}</span> {log.description}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                <time dateTime={log.createdAt} title={formatDateHeure(log.createdAt)}>
                  {formatRelatif(log.createdAt)}
                </time>
                {!compact && log.role && <span>, {ROLE_LABELS[log.role]?.toLowerCase() || log.role}</span>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
