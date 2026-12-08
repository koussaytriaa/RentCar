import { useNavigate, useOutletContext } from "react-router-dom";
import toast from "react-hot-toast";
import { Bell, BellOff, CheckCheck, Trash2 } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton from "../components/ui/Skeleton";
import { FilterTabs, Pagination } from "../components/ui/DataTable";
import { ICONES_NOTIFICATION } from "../lib/notifications";
import useListe from "../hooks/useListe";
import { apiRequest } from "../lib/api";
import { formatDateHeure, formatRelatif } from "../lib/format";
import { panneau } from "../styles";

const FILTRES = [
  { value: "", label: "Toutes" },
  { value: "false", label: "Non lues", compteur: "nonLues" },
];

export default function NotificationsPage() {
  const liste = useListe("/notifications", { filtres: ["lu"], limite: 15 });
  const { relireNotifications } = useOutletContext();
  const navigate = useNavigate();
  const { data, setData, loading, error, reload, params } = liste;

  // Après chaque action : la liste locale ET la pastille de la cloche.
  const majLocale = (fn, nonLues) => {
    setData((d) => ({ ...d, notifications: d.notifications.map(fn), nonLues }));
    relireNotifications();
  };

  async function ouvrir(n) {
    if (!n.lu) {
      await apiRequest(`/notifications/${n._id}/lu`, { method: "PATCH" }).catch(() => {});
      majLocale((x) => (x._id === n._id ? { ...x, lu: true } : x), Math.max(0, data.nonLues - 1));
    }
    if (n.lien) navigate(n.lien);
  }

  async function toutLire() {
    try {
      await apiRequest("/notifications/tout-lu", { method: "PATCH" });
      majLocale((x) => ({ ...x, lu: true }), 0);
      toast.success("Toutes les notifications sont lues.");
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function supprimer(n) {
    try {
      await apiRequest(`/notifications/${n._id}`, { method: "DELETE" });
      setData((d) => ({ ...d, notifications: d.notifications.filter((x) => x._id !== n._id), total: d.total - 1 }));
      relireNotifications();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <>
      <PageHeader
        titre="Notifications"
        description="Réservations, réponses à vos réclamations, avis et messages de l'équipe RentCar."
        actions={
          data?.nonLues > 0 && (
            <Button variant="secondary" size="sm" onClick={toutLire}>
              <CheckCheck className="size-4" aria-hidden="true" />
              Tout marquer comme lu
            </Button>
          )
        }
      />

      <section className={panneau}>
        <div className="border-b border-ink/10 p-3">
          <FilterTabs options={FILTRES} value={params.lu} onChange={(v) => liste.setParam("lu", v)} compteurs={{ nonLues: data?.nonLues }} />
        </div>

        {loading && !data ? (
          <ul>
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="border-b border-ink/5 px-5 py-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="mt-2 h-3 w-3/4" />
              </li>
            ))}
          </ul>
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : data.notifications.length === 0 ? (
          <EmptyState
            icon={params.lu ? BellOff : Bell}
            titre={params.lu ? "Aucune notification non lue" : "Aucune notification"}
            texte="Vous serez prévenu ici quand une réservation change de statut ou qu'on vous répond."
          />
        ) : (
          <ul className={loading ? "opacity-60" : ""}>
            {data.notifications.map((n) => {
              const Icone = ICONES_NOTIFICATION[n.type] || Bell;
              return (
                <li key={n._id} className={`flex items-start gap-2 border-b border-ink/5 last:border-0 ${n.lu ? "" : "bg-accent/[0.05]"}`}>
                  <button type="button" onClick={() => ouvrir(n)} className="flex min-w-0 flex-1 gap-4 px-5 py-4 text-left hover:bg-ink/[0.03]">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${n.lu ? "bg-ink/5 text-muted" : "bg-accent/15 text-accent-ink"}`}>
                      <Icone className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block ${n.lu ? "text-ink/85" : "font-semibold"}`}>
                        {!n.lu && <span className="sr-only">Non lue : </span>}
                        {n.titre}
                      </span>
                      {n.message && <span className="mt-0.5 block text-sm text-muted">{n.message}</span>}
                      <time dateTime={n.createdAt} title={formatDateHeure(n.createdAt)} className="mt-1 block text-xs text-muted">
                        {formatRelatif(n.createdAt)}
                      </time>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => supprimer(n)}
                    aria-label={`Supprimer la notification « ${n.titre} »`}
                    className="m-3 grid size-10 shrink-0 place-items-center rounded-xl text-muted hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="notification" />}
      </section>
    </>
  );
}
