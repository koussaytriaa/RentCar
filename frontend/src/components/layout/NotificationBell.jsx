import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import usePopover from "../../hooks/usePopover";
import { apiRequest } from "../../lib/api";
import { formatRelatif } from "../../lib/format";
import { ICONES_NOTIFICATION } from "../../lib/notifications";
import Skeleton from "../ui/Skeleton";

// Cloche de la barre du haut : pastille du nombre non lu + les 6 dernières notifications.
export default function NotificationBell({ nonLues, onChange }) {
  const { ouvert, setOuvert, fermer, ref, boutonRef } = usePopover();
  const [liste, setListe] = useState(null);
  const navigate = useNavigate();

  // Chargée à chaque ouverture (toujours à jour).
  useEffect(() => {
    if (!ouvert) return undefined;
    let active = true;
    apiRequest("/notifications?limit=6")
      .then(({ notifications }) => active && setListe(notifications))
      .catch(() => active && setListe([]));
    return () => {
      active = false;
    };
  }, [ouvert]);

  async function ouvrir(n) {
    fermer();
    if (!n.lu) {
      await apiRequest(`/notifications/${n._id}/lu`, { method: "PATCH" }).catch(() => {});
      onChange();
    }
    if (n.lien) navigate(n.lien);
  }

  async function toutLire() {
    await apiRequest("/notifications/tout-lu", { method: "PATCH" }).catch(() => {});
    setListe((l) => l?.map((n) => ({ ...n, lu: true })));
    onChange();
  }

  return (
    <div ref={ref} className="relative">
      <button
        ref={boutonRef}
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-haspopup="true"
        aria-label={nonLues ? `Notifications, ${nonLues} non lue${nonLues > 1 ? "s" : ""}` : "Notifications"}
        className="relative grid size-11 place-items-center rounded-xl text-ink/75 transition-colors hover:bg-ink/5 hover:text-ink"
      >
        <Bell className="size-5" aria-hidden="true" />
        {nonLues > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold text-white tabular-nums ring-2 ring-bg"
          >
            {nonLues > 9 ? "9+" : nonLues}
          </span>
        )}
      </button>

      {ouvert && (
        <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-ink/10 bg-surface shadow-2xl shadow-black/30">
          <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
            <p className="font-semibold">Notifications</p>
            {nonLues > 0 && (
              <button type="button" onClick={toutLire} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-accent-ink hover:bg-ink/5">
                <CheckCheck className="size-4" aria-hidden="true" />
                Tout marquer comme lu
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {!liste &&
              Array.from({ length: 3 }, (_, i) => (
                <li key={i} className="px-4 py-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="mt-2 h-3 w-1/2" />
                </li>
              ))}
            {liste?.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">Vous êtes à jour : aucune notification.</li>}
            {liste?.map((n) => {
              const Icone = ICONES_NOTIFICATION[n.type] || Bell;
              return (
                <li key={n._id}>
                  <button
                    type="button"
                    onClick={() => ouvrir(n)}
                    className={`flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-ink/5 ${n.lu ? "" : "bg-accent/[0.06]"}`}
                  >
                    <Icone className={`mt-0.5 size-4 shrink-0 ${n.lu ? "text-muted" : "text-accent-ink"}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.lu ? "text-ink/80" : "font-semibold"}`}>
                        {!n.lu && <span className="sr-only">Non lue : </span>}
                        {n.titre}
                      </span>
                      {n.message && <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{n.message}</span>}
                      <span className="mt-1 block text-xs text-muted">{formatRelatif(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Link to="/notifications" onClick={fermer} className="block border-t border-ink/10 px-4 py-3 text-center text-sm font-semibold text-accent-ink hover:bg-ink/5">
            Voir toutes les notifications
          </Link>
        </div>
      )}
    </div>
  );
}
