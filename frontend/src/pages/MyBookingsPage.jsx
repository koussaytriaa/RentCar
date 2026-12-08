import { useState } from "react";
import { Link } from "react-router-dom";
import ActionIcone from "../components/ui/ActionIcone";
import toast from "react-hot-toast";
import { CalendarDays, Eye, FileDown, Search, X } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import CarCell from "../components/CarCell";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import EmptyState from "../components/ui/EmptyState";
import DataTable, { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { apiRequest } from "../lib/api";
import { aUnRecu, peutAnnuler, telechargerRecu } from "../lib/bookings";
import { FILTRES_RESERVATION } from "../lib/constants";
import { formatDate, formatPeriode, formatPrix, joursEntre, pluriel, statutAffiche } from "../lib/format";
import { panneau } from "../styles";

export default function MyBookingsPage() {
  const liste = useListe("/bookings/mine", { filtres: ["statut"] });
  const { data, setData, params } = liste;
  const [aAnnuler, setAAnnuler] = useState(null);

  async function annuler() {
    const { booking } = await apiRequest(`/bookings/${aAnnuler._id}/annuler`, { method: "PATCH" });
    // Mise à jour locale de la ligne (sans recharger toute la liste).
    setData((d) => ({ ...d, bookings: d.bookings.map((b) => (b._id === booking._id ? { ...b, statut: booking.statut } : b)) }));
    toast.success("Réservation annulée.");
  }

  const colonnes = [
    {
      cle: "voiture",
      titre: "Voiture",
      rendu: (b) => (
        <Link to={`/client/reservations/${b._id}`} className="block rounded-lg hover:opacity-80">
          <CarCell car={b.car} detail={b.car?.owner?.nom} />
        </Link>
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
    { cle: "total", titre: "Total", tri: "prixTotal", align: "right", rendu: (b) => <span className="font-semibold">{formatPrix(b.prixTotal)}</span> },
    { cle: "statut", titre: "Statut", tri: "statut", rendu: (b) => <Badge statut={statutAffiche(b)} /> },
    {
      cle: "demande",
      titre: "Demandée le",
      tri: "createdAt",
      className: "hidden lg:table-cell",
      rendu: (b) => <span className="whitespace-nowrap text-muted">{formatDate(b.createdAt)}</span>,
    },
    {
      cle: "actions",
      titre: <span className="sr-only">Actions</span>,
      align: "right",
      rendu: (b) => (
        <div className="flex justify-end gap-1">
          <ActionIcone label="Voir le détail" icon={Eye} to={`/client/reservations/${b._id}`} />
          {aUnRecu(b) && <ActionIcone label="Télécharger le reçu PDF" icon={FileDown} onClick={() => telechargerRecu(b)} />}
          {peutAnnuler(b) && <ActionIcone label="Annuler la réservation" icon={X} danger onClick={() => setAAnnuler(b)} />}
        </div>
      ),
    },
  ];

  const filtre = params.statut || params.q;

  return (
    <>
      <PageHeader
        titre="Mes réservations"
        description="Toutes vos demandes, leur statut et vos reçus."
        actions={
          <Button to="/accueil#voitures">
            <Search className="size-4" aria-hidden="true" />
            Nouvelle réservation
          </Button>
        }
      />

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs options={FILTRES_RESERVATION} value={params.statut} onChange={(v) => liste.setParam("statut", v)} compteurs={data?.compteurs} label="Filtrer par statut" />
          <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Marque ou modèle…" className="lg:w-72" />
        </div>
        <DataTable
          caption="Mes réservations"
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
                titre="Vous n'avez pas encore réservé"
                texte="Choisissez une voiture dans le catalogue : votre demande apparaîtra ici."
                action={<Button to="/accueil#voitures" size="sm">Trouver une voiture</Button>}
              />
            )
          }
        />
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="réservation" />}
      </section>

      <ConfirmDialog
        open={Boolean(aAnnuler)}
        onClose={() => setAAnnuler(null)}
        onConfirm={annuler}
        titre="Annuler cette réservation ?"
        libelle="Annuler la réservation"
        danger
      >
        {aAnnuler && (
          <p>
            {aAnnuler.car ? `${aAnnuler.car.marque} ${aAnnuler.car.modele}` : "Cette voiture"}, du {formatDate(aAnnuler.dateDebut)} au{" "}
            {formatDate(aAnnuler.dateFin)}. L'agence sera prévenue. Cette action est définitive.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
