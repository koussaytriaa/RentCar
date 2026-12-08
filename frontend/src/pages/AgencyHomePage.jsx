import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarClock, CarFront, Check, ChevronRight, Inbox, Plus, Star, Wallet } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/StatCard";
import Button from "../components/ui/Button";
import Avatar, { VerifiedBadge } from "../components/ui/Avatar";
import CarCell from "../components/CarCell";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import MonthlyChart from "../components/charts/MonthlyChart";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton, { SkeletonStats } from "../components/ui/Skeleton";
import useFetch from "../hooks/useFetch";
import useAuth from "../hooks/useAuth";
import { apiRequest } from "../lib/api";
import { evolution, formatDate, formatPeriode, formatPrix, formatRelatif, joursEntre, pluriel } from "../lib/format";
import { panneau, titreSection } from "../styles";

// En-tête d'un panneau : titre + lien « Tout voir ».
function TetePanneau({ id, titre, lien, libelle = "Tout voir" }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-5 py-4">
      <h2 id={id} className={titreSection}>{titre}</h2>
      {lien && (
        <Link to={lien} className="inline-flex h-10 shrink-0 items-center gap-1 text-sm font-semibold whitespace-nowrap text-accent-ink hover:underline">
          {libelle}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export default function AgencyHomePage() {
  const { user } = useAuth();
  const { data, setData, loading, error, reload } = useFetch("/dashboard/agence");
  const [aRefuser, setARefuser] = useState(null);
  const s = data?.stats;

  // Accepter / refuser depuis la file : la demande quitte la liste, le compteur baisse.
  async function decider(b, statut) {
    // Une erreur remonte à l'appelant : fenêtre de confirmation (Refuser) ou toast (Accepter).
    await apiRequest(`/bookings/${b._id}/statut`, { method: "PATCH", body: { statut } });
    setData((d) => ({
      stats: {
        ...d.stats,
        demandes: d.stats.demandes.filter((x) => x._id !== b._id),
        demandesEnAttente: d.stats.demandesEnAttente - 1,
      },
    }));
    toast.success(statut === "confirmee" ? `Réservation de ${b.client?.nom || "ce client"} confirmée.` : "Demande refusée.");
    if (statut === "confirmee") reload(); // les départs et le revenu changent
  }

  if (error && !s) return <ErrorState message={error} onRetry={reload} />;

  const actions = (
    <Button to="/agence/voitures?nouvelle=1">
      <Plus className="size-4" aria-hidden="true" />
      Ajouter une voiture
    </Button>
  );

  if (loading && !s)
    return (
      <>
        <PageHeader titre={user.nom} description="Les demandes à traiter et l'activité de votre flotte." actions={actions} />
        <div className="space-y-6">
          <Skeleton className="h-56 rounded-2xl" />
          <SkeletonStats nombre={4} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        </div>
      </>
    );

  const evoRevenu = evolution(s.revenuMois, s.revenuMoisPrecedent);
  const totalSerie = s.serie.reduce((t, m) => t + m.revenu, 0);
  const meilleurMois = s.serie.reduce((a, m) => (m.revenu > a.revenu ? m : a), s.serie[0]);

  return (
    <>
      <PageHeader titre={user.nom} description="Les demandes à traiter et l'activité de votre flotte." actions={actions} />

      <div className="space-y-6">
        {/* 1. La file des demandes : ce que l'agence vient faire en premier. */}
        <section aria-labelledby="titre-demandes" className={`${panneau} ${s.demandesEnAttente ? "border-accent/50" : ""}`}>
          <TetePanneau
            id="titre-demandes"
            titre={s.demandesEnAttente ? `${pluriel(s.demandesEnAttente, "demande")} à traiter` : "Demandes à traiter"}
            lien={s.demandesEnAttente > s.demandes.length ? "/agence/reservations?statut=en_attente" : null}
          />
          {s.demandes.length === 0 ? (
            <EmptyState
              icon={Inbox}
              titre="Aucune demande en attente"
              texte={s.voitures.approuvee ? "Les nouvelles demandes de vos clients arriveront ici." : "Ajoutez une voiture : une fois approuvée, elle recevra des demandes."}
            />
          ) : (
            <ul className="divide-y divide-ink/5">
              {s.demandes.map((b) => (
                <li key={b._id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                    <div className="flex min-w-0 items-center gap-3 sm:w-56">
                      <Avatar user={b.client} size="sm" />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-semibold">
                          {b.client?.nom || "Compte supprimé"}
                          {b.client?.verified && <VerifiedBadge compact />}
                        </p>
                        <p className="text-xs text-muted">Demande {formatRelatif(b.createdAt)}</p>
                      </div>
                    </div>
                    <Link to={`/agence/reservations/${b._id}`} className="min-w-0 rounded-lg hover:opacity-80">
                      <CarCell car={b.car} detail={`${formatPeriode(b.dateDebut, b.dateFin)}, ${pluriel(joursEntre(b.dateDebut, b.dateFin), "jour")}`} />
                    </Link>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 md:justify-end">
                    <span className="font-semibold whitespace-nowrap tabular-nums">{formatPrix(b.prixTotal)}</span>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" to={`/agence/reservations/${b._id}`} className="hidden sm:inline-flex">
                        Détail
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => setARefuser(b)}>Refuser</Button>
                      <Button size="sm" onClick={() => decider(b, "confirmee").catch((e) => toast.error(e.message))}>
                        <Check className="size-4" aria-hidden="true" />
                        Accepter
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 2. Chiffres clés */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Voitures"
            value={s.voitures.total}
            detail={`${s.voitures.approuvee} en ligne, ${s.voitures.en_attente} en validation`}
            icon={CarFront}
            to="/agence/voitures"
          />
          <StatCard
            label="Demandes en attente"
            value={s.demandesEnAttente}
            detail={s.demandesEnAttente ? "à accepter ou refuser" : "tout est traité"}
            icon={Inbox}
            alerte={s.demandesEnAttente > 0}
            to="/agence/reservations?statut=en_attente"
          />
          <StatCard
            label="Revenu ce mois-ci"
            value={formatPrix(s.revenuMois)}
            evolution={evoRevenu}
            periode="vs mois dernier"
            detail={evoRevenu === null ? pluriel(s.locationsMois, "location", "locations") : undefined}
            icon={Wallet}
            to="/agence/revenus"
          />
          <StatCard
            label="Note moyenne"
            value={s.note.nombre ? s.note.moyenne.toLocaleString("fr-FR") : "—"}
            detail={s.note.nombre ? `sur 5, ${pluriel(s.note.nombre, "avis", "avis")}` : "pas encore d'avis"}
            icon={Star}
            to="/agence/avis"
          />
        </div>

        {/* 3. Six derniers mois : revenu et demandes, deux graphiques (deux unités différentes). */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="titre-revenu" className={`${panneau} p-5`}>
            <h2 id="titre-revenu" className={titreSection}>Chiffre d'affaires</h2>
            <p className="mb-4 text-sm text-muted">Locations confirmées, par mois de départ, 6 derniers mois.</p>
            <MonthlyChart
              data={s.serie}
              series={[{ cle: "revenu", label: "Chiffre d'affaires", format: formatPrix }]}
              resume={`Chiffre d'affaires des 6 derniers mois : ${formatPrix(totalSerie)} au total, meilleur mois ${meilleurMois?.mois} avec ${formatPrix(meilleurMois?.revenu || 0)}.`}
            />
          </section>
          <section aria-labelledby="titre-volume" className={`${panneau} p-5`}>
            <h2 id="titre-volume" className={titreSection}>Demandes et locations</h2>
            <p className="mb-4 text-sm text-muted">Demandes reçues et locations confirmées, par mois.</p>
            <MonthlyChart
              data={s.serie}
              series={[
                { cle: "demandes", label: "Demandes reçues" },
                { cle: "locations", label: "Locations confirmées" },
              ]}
              resume={`Sur 6 mois : ${s.serie.reduce((t, m) => t + m.demandes, 0)} demandes reçues, ${s.serie.reduce((t, m) => t + m.locations, 0)} locations confirmées.`}
            />
          </section>
        </div>

        {/* 4. Prochains départs */}
        <section aria-labelledby="titre-departs" className={panneau}>
          <TetePanneau id="titre-departs" titre="Prochains départs" lien="/agence/calendrier" libelle="Calendrier" />
          {s.departs.length === 0 ? (
            <EmptyState icon={CalendarClock} titre="Aucun départ prévu" texte="Les locations confirmées à venir s'afficheront ici." />
          ) : (
            <ul className="divide-y divide-ink/5">
              {s.departs.map((b) => (
                <li key={b._id}>
                  <Link to={`/agence/reservations/${b._id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-ink/[0.03]">
                    <CarCell car={b.car} detail={b.client?.nom} />
                    <span className="shrink-0 text-right text-sm whitespace-nowrap">
                      <span className="block font-semibold">{formatDate(b.dateDebut)}</span>
                      <span className="text-muted">{pluriel(joursEntre(b.dateDebut, b.dateFin), "jour")}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(aRefuser)}
        onClose={() => setARefuser(null)}
        onConfirm={() => decider(aRefuser, "refusee")}
        titre="Refuser cette demande ?"
        libelle="Refuser la demande"
        danger
      >
        {aRefuser && (
          <p>
            {aRefuser.client?.nom || "Le client"} sera prévenu. {aRefuser.car ? `${aRefuser.car.marque} ${aRefuser.car.modele}` : "La voiture"} redevient
            disponible du {formatDate(aRefuser.dateDebut)} au {formatDate(aRefuser.dateFin)}.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
