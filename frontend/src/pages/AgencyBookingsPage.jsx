import { useState } from "react";
import toast from "react-hot-toast";
import { CalendarDays, Check, Eye, FileDown, Search, X } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Avatar, { VerifiedBadge } from "../components/ui/Avatar";
import ActionIcone from "../components/ui/ActionIcone";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import CarCell from "../components/CarCell";
import ExportButtons from "../components/ExportButtons";
import EmptyState from "../components/ui/EmptyState";
import DataTable, { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { apiRequest } from "../lib/api";
import { aUnRecu, telechargerRecu } from "../lib/bookings";
import { FILTRES_RESERVATION } from "../lib/constants";
import { formatDate, formatPeriode, formatPrix, formatRelatif, joursEntre, pluriel, statutAffiche } from "../lib/format";
import { panneau } from "../styles";

export default function AgencyBookingsPage() {
  const liste = useListe("/bookings/agence", { filtres: ["statut"] });
  const { data, setData, params } = liste;
  const [aRefuser, setARefuser] = useState(null);

  // Accepte ou refuse ; la ligne et les compteurs des pastilles sont mis à jour sur place.
  async function decider(b, statut) {
    const { booking } = await apiRequest(`/bookings/${b._id}/statut`, { method: "PATCH", body: { statut } });
    setData((d) => ({
      ...d,
      bookings: d.bookings.map((x) => (x._id === b._id ? { ...x, statut: booking.statut, numeroRecu: booking.numeroRecu } : x)),
      compteurs: { ...d.compteurs, en_attente: d.compteurs.en_attente - 1, [statut]: (d.compteurs[statut] || 0) + 1 },
    }));
    toast.success(statut === "confirmee" ? `Réservation de ${b.client?.nom || "ce client"} confirmée.` : "Demande refusée.");
  }

  const colonnes = [
    {
      cle: "client",
      titre: "Client",
      rendu: (b) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar user={b.client} size="sm" />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate font-semibold">
              {b.client?.nom || "Compte supprimé"}
              {b.client?.verified && <VerifiedBadge compact />}
            </p>
            {b.client?.telephone && <p className="text-xs text-muted">{b.client.telephone}</p>}
          </div>
        </div>
      ),
    },
    {
      cle: "voiture",
      titre: "Voiture",
      className: "hidden md:table-cell",
      rendu: (b) => <CarCell car={b.car} />,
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
      cle: "demande",
      titre: "Reçue",
      tri: "createdAt",
      className: "hidden xl:table-cell",
      rendu: (b) => <span className="whitespace-nowrap text-muted" title={formatDate(b.createdAt)}>{formatRelatif(b.createdAt)}</span>,
    },
    {
      cle: "actions",
      titre: <span className="sr-only">Actions</span>,
      align: "right",
      rendu: (b) => (
        <div className="flex justify-end gap-1">
          {b.statut === "en_attente" && (
            <>
              <ActionIcone label={`Accepter la demande de ${b.client?.nom || "ce client"}`} icon={Check} onClick={() => decider(b, "confirmee").catch((e) => toast.error(e.message))} />
              <ActionIcone label={`Refuser la demande de ${b.client?.nom || "ce client"}`} icon={X} danger onClick={() => setARefuser(b)} />
            </>
          )}
          {aUnRecu(b) && <ActionIcone label="Télécharger le reçu PDF" icon={FileDown} onClick={() => telechargerRecu(b)} />}
          <ActionIcone label="Voir le détail" icon={Eye} to={`/agence/reservations/${b._id}`} />
        </div>
      ),
    },
  ];

  const filtre = params.statut || params.q;

  return (
    <>
      <PageHeader
        titre="Réservations reçues"
        description="Acceptez ou refusez les demandes, retrouvez l'historique et les reçus."
        actions={<ExportButtons filtres={{ statut: params.statut, q: params.q }} />}
      />

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs options={FILTRES_RESERVATION} value={params.statut} onChange={(v) => liste.setParam("statut", v)} compteurs={data?.compteurs} label="Filtrer par statut" />
          <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Client ou voiture…" className="lg:w-72" />
        </div>
        <DataTable
          caption="Réservations reçues"
          colonnes={colonnes}
          lignes={data?.bookings}
          loading={liste.loading}
          error={liste.error}
          onRetry={liste.reload}
          sort={params.sort}
          onSort={liste.setSort}
          vide={
            filtre ? (
              <EmptyState
                icon={Search}
                titre="Aucune réservation ne correspond"
                texte="Essayez un autre statut ou une autre recherche."
                action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer les filtres</Button>}
              />
            ) : (
              <EmptyState
                icon={CalendarDays}
                titre="Aucune réservation reçue"
                texte="Les demandes de vos clients arriveront ici dès qu'une de vos voitures sera en ligne."
                action={<Button variant="secondary" size="sm" to="/agence/voitures">Voir mes voitures</Button>}
              />
            )
          }
        />
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="réservation" />}
      </section>

      <ConfirmDialog open={Boolean(aRefuser)} onClose={() => setARefuser(null)} onConfirm={() => decider(aRefuser, "refusee")} titre="Refuser cette demande ?" libelle="Refuser la demande" danger>
        {aRefuser && (
          <p>
            {aRefuser.client?.nom || "Le client"} sera prévenu. {aRefuser.car ? `${aRefuser.car.marque} ${aRefuser.car.modele}` : "La voiture"} redevient disponible du {formatDate(aRefuser.dateDebut)} au {formatDate(aRefuser.dateFin)}.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
