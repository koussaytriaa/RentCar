import { Link } from "react-router-dom";
import { CalendarCheck, CarFront, ChevronRight, MessageSquareWarning, ShieldCheck, Users } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/StatCard";
import Avatar from "../components/ui/Avatar";
import CarCell from "../components/CarCell";
import MonthlyChart from "../components/charts/MonthlyChart";
import ActivityList from "../components/ActivityList";
import { RoleBadge } from "../components/layout/UserMenu";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton, { SkeletonStats } from "../components/ui/Skeleton";
import useFetch from "../hooks/useFetch";
import { formatNombre, formatPrix, formatRelatif, pluriel } from "../lib/format";
import { panneau, titreSection } from "../styles";

// Une colonne de la file de modération : titre + nombre, 4 éléments, lien vers la liste complète.
function FileModeration({ id, titre, nombre, lien, icon: Icone, chargement, vide, children }) {
  return (
    <section aria-labelledby={id} className={`${panneau} flex flex-col ${nombre ? "border-accent/50" : ""}`}>
      <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-5 py-4">
        <h2 id={id} className="flex items-center gap-2 font-semibold">
          <Icone className="size-4 text-muted" aria-hidden="true" />
          {titre}
        </h2>
        <span className={`rounded-lg px-2 py-0.5 text-sm font-bold tabular-nums ${nombre ? "bg-accent/15 text-accent-ink" : "bg-ink/5 text-muted"}`}>
          {nombre ?? "…"}
        </span>
      </div>
      <div className="flex-1">
        {chargement ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : nombre === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted">{vide}</p>
        ) : (
          <ul className="divide-y divide-ink/5">{children}</ul>
        )}
      </div>
      {nombre > 0 && (
        <Link to={lien} className="flex h-12 items-center justify-center gap-1 border-t border-ink/10 text-sm font-semibold text-accent-ink hover:bg-ink/[0.03]">
          Tout traiter
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

// Accueil administrateur : d'abord ce qui attend une décision, puis l'activité de la plateforme.
export default function DashboardPage() {
  const statsReq = useFetch("/admin/stats");
  const voitures = useFetch("/admin/cars?statut=en_attente&limit=4&sort=updatedAt");
  const plaintes = useFetch("/complaints?statut=ouverte&limit=4&sort=createdAt");
  const profils = useFetch("/admin/users?etat=a_verifier&limit=4&sort=createdAt");
  const s = statsReq.data?.stats;

  if (statsReq.error && !s) return <ErrorState message={statsReq.error} onRetry={statsReq.reload} />;

  const totalSerie = (cle) => s.serie.reduce((t, m) => t + m[cle], 0);

  return (
    <>
      <PageHeader titre="Tableau de bord" description="Ce qui attend une décision, puis l'activité de la plateforme." />

      <div className="space-y-6">
        {/* 1. File de modération */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <FileModeration
            id="file-voitures"
            titre="Voitures à valider"
            nombre={voitures.data?.total}
            lien="/admin/voitures?statut=en_attente"
            icon={CarFront}
            chargement={!voitures.data}
            vide="Aucune annonce en attente."
          >
            {voitures.data?.cars.map((c) => (
              <li key={c._id}>
                <Link to="/admin/voitures?statut=en_attente" className="block px-5 py-3 hover:bg-ink/[0.03]">
                  <CarCell car={c} detail={`${c.owner?.nom || "Agence supprimée"}, ${formatRelatif(c.updatedAt)}`} />
                </Link>
              </li>
            ))}
          </FileModeration>
          <FileModeration
            id="file-plaintes"
            titre="Réclamations ouvertes"
            nombre={plaintes.data?.total}
            lien="/admin/reclamations?statut=ouverte"
            icon={MessageSquareWarning}
            chargement={!plaintes.data}
            vide="Aucune réclamation en attente de réponse."
          >
            {plaintes.data?.complaints.map((c) => (
              <li key={c._id}>
                <Link to="/admin/reclamations?statut=ouverte" className="block px-5 py-3 hover:bg-ink/[0.03]">
                  <p className="flex justify-between gap-3 text-sm">
                    <span className="truncate font-semibold">{c.client?.nom || "Compte supprimé"}</span>
                    <span className="shrink-0 text-xs text-muted">{formatRelatif(c.createdAt)}</span>
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-sm text-muted">{c.message}</p>
                </Link>
              </li>
            ))}
          </FileModeration>
          <FileModeration
            id="file-profils"
            titre="Profils à vérifier"
            nombre={profils.data?.total}
            lien="/admin/utilisateurs?etat=a_verifier"
            icon={ShieldCheck}
            chargement={!profils.data}
            vide="Tous les profils complets sont vérifiés."
          >
            {profils.data?.users.map((u) => (
              <li key={u._id}>
                <Link to={`/admin/utilisateurs?etat=a_verifier&q=${encodeURIComponent(u.email)}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ink/[0.03]">
                  <Avatar user={u} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{u.nom}</span>
                  <RoleBadge role={u.role} />
                </Link>
              </li>
            ))}
          </FileModeration>
        </div>

        {/* 2. Chiffres clés */}
        {!s ? (
          <SkeletonStats nombre={4} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Utilisateurs"
              value={formatNombre(s.users.total)}
              detail={`${pluriel(s.users.client, "client")}, ${pluriel(s.users.agence, "agence")}`}
              icon={Users}
              to="/admin/utilisateurs"
            />
            <StatCard label="Voitures" value={formatNombre(s.cars.total)} detail={`${s.cars.approuvee} en ligne`} icon={CarFront} to="/admin/voitures" />
            <StatCard
              label="Réservations"
              value={formatNombre(s.bookings.total)}
              detail={`${formatPrix(s.revenue)} confirmés au total`}
              icon={CalendarCheck}
              to="/admin/reservations"
            />
            <StatCard
              label="Réclamations ouvertes"
              value={s.reclamationsOuvertes}
              detail={s.reclamationsOuvertes ? "en attente de réponse" : "tout est traité"}
              icon={MessageSquareWarning}
              alerte={s.reclamationsOuvertes > 0}
              to="/admin/reclamations?statut=ouverte"
            />
          </div>
        )}

        {/* 3. Six derniers mois : une grandeur par graphique (DT, réservations, inscriptions). */}
        {!s ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section aria-labelledby="titre-ca" className={`${panneau} p-5`}>
                <h2 id="titre-ca" className={titreSection}>Chiffre d'affaires</h2>
                <p className="mb-4 text-sm text-muted">Locations confirmées, toutes agences, par mois de départ.</p>
                <MonthlyChart
                  data={s.serie}
                  series={[{ cle: "revenu", label: "Chiffre d'affaires", format: formatPrix }]}
                  resume={`Chiffre d'affaires des 6 derniers mois : ${formatPrix(totalSerie("revenu"))}.`}
                />
              </section>
              <section aria-labelledby="titre-resa" className={`${panneau} p-5`}>
                <h2 id="titre-resa" className={titreSection}>Réservations</h2>
                <p className="mb-4 text-sm text-muted">Demandes créées et locations confirmées, par mois.</p>
                <MonthlyChart
                  data={s.serie}
                  series={[
                    { cle: "demandes", label: "Demandes" },
                    { cle: "locations", label: "Locations confirmées" },
                  ]}
                  resume={`Sur 6 mois : ${totalSerie("demandes")} demandes, ${totalSerie("locations")} locations confirmées.`}
                />
              </section>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section aria-labelledby="titre-inscriptions" className={`${panneau} p-5`}>
                <h2 id="titre-inscriptions" className={titreSection}>Nouveaux comptes</h2>
                <p className="mb-4 text-sm text-muted">Inscriptions de clients et d'agences, par mois.</p>
                <MonthlyChart
                  data={s.serie}
                  series={[{ cle: "inscriptions", label: "Inscriptions" }]}
                  resume={`${totalSerie("inscriptions")} inscriptions sur les 6 derniers mois.`}
                />
              </section>
              <section aria-labelledby="titre-activite" className={`${panneau} flex flex-col`}>
                <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-5 py-4">
                  <h2 id="titre-activite" className={titreSection}>Activité récente</h2>
                  <Link to="/admin/journal" className="inline-flex h-10 shrink-0 items-center gap-1 text-sm font-semibold whitespace-nowrap text-accent-ink hover:underline">
                    Journal
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
                {s.activite.length === 0 ? <EmptyState titre="Aucune activité pour l'instant" /> : <ActivityList logs={s.activite} />}
              </section>
            </div>
          </>
        )}
      </div>
    </>
  );
}
