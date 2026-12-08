import { Link } from "react-router-dom";
import { CalendarCheck, CalendarClock, ChevronRight, FileDown, Heart, MapPin, MessageSquareWarning, Phone, Search, Star, Wallet } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/StatCard";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import CarCell from "../components/CarCell";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton, { SkeletonStats } from "../components/ui/Skeleton";
import useFetch from "../hooks/useFetch";
import useAuth from "../hooks/useAuth";
import { telechargerRecu } from "../lib/bookings";
import { firstCarImage } from "../lib/images";
import { formatDate, formatPeriode, formatPrix, joursEntre, pluriel, statutAffiche } from "../lib/format";
import { panneau, titreSection } from "../styles";

// « Billet » du prochain départ : la chose la plus utile pour un client qui revient.
function ProchainDepart({ booking, jours, enCours }) {
  const b = enCours || booking;
  if (!b) {
    return (
      <section className={`${panneau} grid h-full place-items-center`} aria-labelledby="titre-depart">
        <h2 id="titre-depart" className="sr-only">Prochain départ</h2>
        <EmptyState
          icon={CalendarClock}
          titre="Aucun départ prévu"
          texte="Choisissez une voiture et vos dates : votre prochain départ s'affichera ici."
          action={
            <Button to="/accueil#voitures">
              <Search className="size-4" aria-hidden="true" />
              Trouver une voiture
            </Button>
          }
        />
      </section>
    );
  }
  const image = firstCarImage(b.car);
  const titre = enCours ? "Location en cours" : jours === 0 ? "Départ aujourd'hui" : `Départ dans ${pluriel(jours, "jour")}`;

  return (
    <section aria-labelledby="titre-depart" className={`${panneau} relative h-full overflow-hidden`}>
      <div className="grid h-full grid-cols-1 sm:grid-cols-[1fr_14rem]">
        <div className="p-5 sm:p-6">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-accent-ink">
            <CalendarCheck className="size-4" aria-hidden="true" />
            <span id="titre-depart">{titre}</span>
          </p>
          <p className="mt-2 font-stretch-expanded text-2xl font-extrabold tracking-tight sm:text-3xl">
            {b.car ? `${b.car.marque} ${b.car.modele}` : "Voiture supprimée"}
          </p>
          <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Départ</dt>
              <dd className="font-semibold">{formatDate(b.dateDebut)}</dd>
            </div>
            <div>
              <dt className="text-muted">Retour</dt>
              <dd className="font-semibold">{formatDate(b.dateFin)}</dd>
            </div>
            {b.car?.ville && (
              <div className="flex items-center gap-1.5">
                <MapPin className="size-4 text-muted" aria-hidden="true" />
                <dt className="sr-only">Lieu de retrait</dt>
                <dd>{b.car.ville}</dd>
              </div>
            )}
            {b.car?.owner?.telephone && (
              <div className="flex items-center gap-1.5">
                <Phone className="size-4 text-muted" aria-hidden="true" />
                <dt className="sr-only">Agence</dt>
                <dd>
                  {b.car.owner.nom},{" "}
                  <a href={`tel:${b.car.owner.telephone.replace(/\s/g, "")}`} className="font-medium underline-offset-4 hover:underline">
                    {b.car.owner.telephone}
                  </a>
                </dd>
              </div>
            )}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button size="sm" to={`/client/reservations/${b._id}`}>
              Voir la réservation
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => telechargerRecu(b)}
            >
              <FileDown className="size-4" aria-hidden="true" />
              Reçu PDF
            </Button>
          </div>
        </div>
        {/* Talon du billet : photo de la voiture, séparée par une ligne pointillée. */}
        <div className="relative hidden border-l border-dashed border-ink/20 sm:block">
          {image && <img src={image} alt="" className="size-full object-cover" />}
        </div>
      </div>
    </section>
  );
}

export default function ClientHomePage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch("/dashboard/client");
  const s = data?.stats;
  const prenom = user.nom.split(" ")[0];

  if (error && !s) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <PageHeader
        titre={`Bonjour ${prenom}`}
        description="Vos prochaines locations et ce qu'il reste à faire."
        actions={
          <Button to="/accueil#voitures">
            <Search className="size-4" aria-hidden="true" />
            Trouver une voiture
          </Button>
        }
      />

      {loading && !s ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
          <SkeletonStats nombre={3} />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ProchainDepart booking={s.prochainDepart} jours={s.joursAvantDepart} enCours={s.enCours} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1">
              <StatCard
                label="Réservations actives"
                value={s.actives}
                detail="en attente ou confirmées"
                icon={CalendarCheck}
                to="/client/reservations"
              />
              <StatCard
                label="Total dépensé"
                value={formatPrix(s.totalDepense)}
                detail={pluriel(s.locationsConfirmees, "location confirmée", "locations confirmées")}
                icon={Wallet}
              />
              <StatCard
                label="Prochain départ"
                value={s.prochainDepart ? formatDate(s.prochainDepart.dateDebut).replace(/ \d{4}$/, "") : "Aucun"}
                detail={s.prochainDepart ? (s.joursAvantDepart === 0 ? "aujourd'hui" : `dans ${pluriel(s.joursAvantDepart, "jour")}`) : "réservez une voiture"}
                icon={CalendarClock}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section aria-labelledby="titre-recentes" className={`${panneau} lg:col-span-2`}>
              <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-5 py-4">
                <h2 id="titre-recentes" className={titreSection}>Réservations récentes</h2>
                <Link to="/client/reservations" className="inline-flex h-10 shrink-0 items-center gap-1 text-sm font-semibold whitespace-nowrap text-accent-ink hover:underline">
                  Tout voir
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
              {s.recentes.length === 0 ? (
                <EmptyState titre="Aucune réservation pour l'instant" texte="Vos demandes apparaîtront ici dès votre première réservation." />
              ) : (
                <ul>
                  {s.recentes.map((b) => (
                    <li key={b._id}>
                      <Link
                        to={`/client/reservations/${b._id}`}
                        className="flex items-center justify-between gap-4 border-b border-ink/5 px-5 py-3 last:border-0 hover:bg-ink/[0.03]"
                      >
                        <CarCell car={b.car} detail={`${formatPeriode(b.dateDebut, b.dateFin)}, ${pluriel(joursEntre(b.dateDebut, b.dateFin), "jour")}`} />
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <Badge statut={statutAffiche(b)} />
                          <span className="text-sm tabular-nums text-muted">{formatPrix(b.prixTotal)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="titre-suivi" className={`${panneau} p-5`}>
              <h2 id="titre-suivi" className={titreSection}>Suivi</h2>
              <ul className="mt-3 divide-y divide-ink/5">
                {[
                  { to: "/client/favoris", icon: Heart, label: "Voitures favorites", n: s.favoris },
                  { to: "/client/avis", icon: Star, label: "Avis publiés", n: s.avis },
                  { to: "/client/reclamations", icon: MessageSquareWarning, label: "Réclamations ouvertes", n: s.reclamationsOuvertes },
                ].map(({ to, icon: Icone, label, n }) => (
                  <li key={to}>
                    <Link to={to} className="flex h-14 items-center gap-3 rounded-lg px-1 hover:bg-ink/[0.03]">
                      <Icone className="size-5 text-muted" aria-hidden="true" />
                      <span className="flex-1">{label}</span>
                      <span className="font-stretch-semi-expanded text-lg font-bold tabular-nums">{n}</span>
                      <ChevronRight className="size-4 text-muted" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
