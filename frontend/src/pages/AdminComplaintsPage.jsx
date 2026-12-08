import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Check, MessageSquareWarning, RotateCcw, Search } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Avatar from "../components/ui/Avatar";
import CarCell from "../components/CarCell";
import ReplyForm from "../components/forms/ReplyForm";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Skeleton";
import { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { apiRequest } from "../lib/api";
import { formatDateHeure, formatPeriode } from "../lib/format";
import { panneau } from "../styles";

const FILTRES = [
  { value: "ouverte", label: "Ouvertes" },
  { value: "resolue", label: "Résolues" },
  { value: "", label: "Toutes" },
];

// Réclamations des clients : l'admin répond (la réclamation passe en « résolue ») ou la rouvre.
// Par défaut, la page montre les réclamations ouvertes (le travail à faire), les plus anciennes d'abord.
export default function AdminComplaintsPage() {
  const liste = useListe("/complaints", { filtres: ["statut"], tri: "createdAt", defauts: { statut: "ouverte" } });
  const { data, setData, loading, error, reload, params } = liste;

  async function mettreAJour(c, body, message) {
    const { complaint } = await apiRequest(`/complaints/${c._id}`, { method: "PATCH", body });
    setData((d) => ({
      ...d,
      // Une réclamation qui ne correspond plus au filtre quitte la liste.
      complaints: params.statut && complaint.statut !== params.statut ? d.complaints.filter((x) => x._id !== c._id) : d.complaints.map((x) => (x._id === c._id ? complaint : x)),
      ouvertes: d.ouvertes + (complaint.statut === "ouverte" ? 1 : -1),
    }));
    toast.success(message);
  }

  return (
    <>
      <PageHeader titre="Réclamations" description="Répondez aux clients : la réponse ferme la réclamation et le client est prévenu." />
      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs options={FILTRES} value={params.statut} onChange={(v) => liste.setParam("statut", v)} compteurs={{ ouverte: data?.ouvertes }} label="Filtrer par statut" />
          <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Client ou mot du message…" className="lg:w-72" />
        </div>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <table className="w-full">
            <tbody>
              <SkeletonRows lignes={3} colonnes={2} />
            </tbody>
          </table>
        ) : data.complaints.length === 0 ? (
          params.q ? (
            <EmptyState icon={Search} titre="Aucune réclamation ne correspond" action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer la recherche</Button>} />
          ) : (
            <EmptyState icon={params.statut === "ouverte" ? Check : MessageSquareWarning} titre={params.statut === "ouverte" ? "Aucune réclamation ouverte" : "Aucune réclamation"} texte={params.statut === "ouverte" ? "Tout est traité." : undefined} />
          )
        ) : (
          <ul className={`divide-y divide-ink/5 ${loading ? "opacity-60" : ""}`}>
            {data.complaints.map((c) => (
              <li key={c._id} className="grid grid-cols-1 gap-4 px-5 py-5 lg:grid-cols-[1fr_1fr]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar user={c.client} size="sm" />
                      <div>
                        <p className="font-semibold">{c.client?.nom || "Compte supprimé"}</p>
                        <p className="text-xs text-muted">{c.client?.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted">{formatDateHeure(c.createdAt)}</span>
                      <Badge statut={c.statut} />
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed">{c.message}</p>
                  {c.booking && (
                    <Link to={`/admin/reservations/${c.booking._id}`} className="mt-3 inline-block rounded-lg hover:opacity-80">
                      <CarCell car={c.booking.car} detail={formatPeriode(c.booking.dateDebut, c.booking.dateFin)} />
                    </Link>
                  )}
                </div>
                <div>
                  {c.statut === "ouverte" ? (
                    <ReplyForm
                      initial={c.reponse}
                      onSubmit={(reponse) => mettreAJour(c, { reponse, statut: "resolue" }, `Réponse envoyée à ${c.client?.nom || "le client"}.`)}
                    />
                  ) : (
                    <div className="space-y-3">
                      {c.reponse && (
                        <div className="rounded-xl border-l-2 border-ok bg-ok/5 p-4 text-sm">
                          <p className="font-semibold">Réponse envoyée</p>
                          <p className="mt-1 leading-relaxed text-ink/85">{c.reponse}</p>
                        </div>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => mettreAJour(c, { statut: "ouverte" }, "Réclamation rouverte.").catch((e) => toast.error(e.message))}
                      >
                        <RotateCcw className="size-4" aria-hidden="true" />
                        Rouvrir
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="réclamation" />}
      </section>
    </>
  );
}
