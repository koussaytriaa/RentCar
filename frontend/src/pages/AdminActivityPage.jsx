import { History, Search } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Select from "../components/ui/Select";
import ActivityList from "../components/ActivityList";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Skeleton";
import { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { panneau } from "../styles";

const DOMAINES = [
  { value: "", label: "Tout" },
  { value: "reservation", label: "Réservations" },
  { value: "voiture", label: "Voitures" },
  { value: "avis", label: "Avis" },
  { value: "reclamation", label: "Réclamations" },
  { value: "compte", label: "Comptes" },
  { value: "profil", label: "Profils" },
];
const ROLES = [
  { value: "client", label: "Clients" },
  { value: "agence", label: "Agences" },
  { value: "admin", label: "Administrateurs" },
];

// Journal d'activité : qui a fait quoi, et quand (collection ActivityLog).
export default function AdminActivityPage() {
  const liste = useListe("/admin/activity", { filtres: ["action", "role"], limite: 20 });
  const { data, loading, error, reload, params } = liste;
  const filtre = params.action || params.role || params.q;

  return (
    <>
      <PageHeader titre="Journal d'activité" description="Les actions des utilisateurs sur la plateforme, de la plus récente à la plus ancienne." />

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 xl:flex-row xl:items-center xl:justify-between">
          <FilterTabs options={DOMAINES} value={params.action} onChange={(v) => liste.setParam("action", v)} label="Filtrer par type d'action" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Select aria-label="Filtrer par rôle" value={params.role} onChange={(e) => liste.setParam("role", e.target.value)} placeholder="Tous les rôles" options={ROLES} className="sm:w-48 [&_select]:h-11" />
            <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Nom ou action…" className="sm:w-64" />
          </div>
        </div>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <table className="w-full">
            <tbody>
              <SkeletonRows lignes={8} colonnes={2} />
            </tbody>
          </table>
        ) : data.logs.length === 0 ? (
          filtre ? (
            <EmptyState icon={Search} titre="Aucune action ne correspond" action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer les filtres</Button>} />
          ) : (
            <EmptyState icon={History} titre="Le journal est vide" texte="Les inscriptions, réservations et modérations apparaîtront ici." />
          )
        ) : (
          <div className={loading ? "opacity-60" : ""}>
            <ActivityList logs={data.logs} />
          </div>
        )}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="action" />}
      </section>
    </>
  );
}
