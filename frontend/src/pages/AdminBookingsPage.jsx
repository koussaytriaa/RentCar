import { Link } from "react-router-dom";
import { CalendarDays, Eye, FileDown, Search } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Avatar from "../components/ui/Avatar";
import ActionIcone from "../components/ui/ActionIcone";
import CarCell from "../components/CarCell";
import ExportButtons from "../components/ExportButtons";
import EmptyState from "../components/ui/EmptyState";
import DataTable, { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { aUnRecu, telechargerRecu } from "../lib/bookings";
import { FILTRES_RESERVATION } from "../lib/constants";
import { formatDate, formatPeriode, formatPrix, joursEntre, pluriel, statutAffiche } from "../lib/format";
import { panneau } from "../styles";

// Toutes les réservations de la plateforme (lecture seule : ce sont les agences qui décident).
export default function AdminBookingsPage() {
  const liste = useListe("/admin/bookings", { filtres: ["statut"] });
  const { data, params } = liste;

  const colonnes = [
    {
      cle: "voiture",
      titre: "Voiture",
      rendu: (b) => (
        <Link to={`/admin/reservations/${b._id}`} className="block rounded-lg hover:opacity-80">
          <CarCell car={b.car} detail={b.car?.owner?.nom || "Agence supprimée"} />
        </Link>
      ),
    },
    {
      cle: "client",
      titre: "Client",
      className: "hidden md:table-cell",
      rendu: (b) => (
        <span className="flex min-w-0 items-center gap-2">
          <Avatar user={b.client} size="sm" />
          <span className="truncate">{b.client?.nom || "Compte supprimé"}</span>
        </span>
      ),
    },
    {
      cle: "dates",
      titre: "Dates",
      tri: "dateDebut",
      rendu: (b) => (
        <>
          <span className="block whitespace-nowrap">{formatPeriode(b.dateDebut, b.dateFin)}</span>
          <span className="text-muted">{pluriel(joursEntre(b.dateDebut, b.dateFin), "jour")}</span>
        </>
      ),
    },
    { cle: "total", titre: "Total", tri: "prixTotal", align: "right", rendu: (b) => <span className="font-semibold whitespace-nowrap">{formatPrix(b.prixTotal)}</span> },
    { cle: "statut", titre: "Statut", tri: "statut", rendu: (b) => <Badge statut={statutAffiche(b)} /> },
    {
      cle: "cree",
      titre: "Créée le",
      tri: "createdAt",
      className: "hidden xl:table-cell",
      rendu: (b) => <span className="whitespace-nowrap text-muted">{formatDate(b.createdAt)}</span>,
    },
    {
      cle: "actions",
      titre: <span className="sr-only">Actions</span>,
      align: "right",
      rendu: (b) => (
        <div className="flex justify-end gap-1">
          {aUnRecu(b) && <ActionIcone label="Télécharger le reçu PDF" icon={FileDown} onClick={() => telechargerRecu(b)} />}
          <ActionIcone label="Voir le détail" icon={Eye} to={`/admin/reservations/${b._id}`} />
        </div>
      ),
    },
  ];

  const filtre = params.statut || params.q;

  return (
    <>
      <PageHeader
        titre="Réservations"
        description="Toutes les réservations de la plateforme, toutes agences confondues."
        actions={<ExportButtons filtres={{ statut: params.statut, q: params.q }} />}
      />

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs options={FILTRES_RESERVATION} value={params.statut} onChange={(v) => liste.setParam("statut", v)} compteurs={data?.compteurs} label="Filtrer par statut" />
          <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Client, voiture, n° de reçu…" className="lg:w-72" />
        </div>
        <DataTable
          caption="Toutes les réservations"
          colonnes={colonnes}
          lignes={data?.bookings}
          loading={liste.loading}
          error={liste.error}
          onRetry={liste.reload}
          sort={params.sort}
          onSort={liste.setSort}
          vide={
            filtre ? (
              <EmptyState icon={Search} titre="Aucune réservation ne correspond" action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer les filtres</Button>} />
            ) : (
              <EmptyState icon={CalendarDays} titre="Aucune réservation" texte="Les réservations des clients apparaîtront ici." />
            )
          }
        />
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="réservation" />}
      </section>
    </>
  );
}
