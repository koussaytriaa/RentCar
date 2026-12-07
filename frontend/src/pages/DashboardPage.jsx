import { useMemo, useState } from "react";
import { CalendarCheck, CarFront, ClipboardCheck, MessageSquareWarning, Trash2, Users } from "lucide-react";
import AnimatedBackground from "../components/layout/AnimatedBackground";
import ReplyForm from "../components/forms/ReplyForm";
import RevenueChart from "../components/RevenueChart";
import StatCard from "../components/StatCard";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Chips from "../components/ui/Chips";
import Modal from "../components/ui/Modal";
import Stars from "../components/ui/Stars";
import useFetch from "../hooks/useFetch";
import { apiRequest, deleteReview } from "../lib/api";
import { ROLE_LABELS } from "../lib/constants";
import { firstCarImage } from "../lib/images";
import { formatDate, formatNombre, formatPeriode, formatPrix, pluriel } from "../lib/format";
import { messageErreur, messageSucces, titrePage, titreSection, wrap } from "../styles";
import dashboardBg from "../assets/dashboard-nuit.webp";

const ROLES = [
  { value: "tous", label: "Tous" },
  { value: "client", label: "Clients" },
  { value: "agence", label: "Agences" },
  { value: "admin", label: "Administrateurs" },
  { value: "suspendus", label: "Suspendus" },
];

// Ce que la suspension change, dit avant de confirmer.
const EFFETS_SUSPENSION = {
  client:
    "Le client ne peut plus se connecter ni réserver. Ses demandes en attente sont annulées ; ses locations confirmées sont conservées.",
  agence:
    "L'agence ne peut plus se connecter et ses voitures disparaissent du catalogue. Les demandes en attente sur ses voitures sont refusées ; les locations confirmées sont conservées.",
};

function Chargement({ hauteur = "h-28", lignes = 3 }) {
  return (
    <ul className="mt-5 space-y-4" aria-hidden="true">
      {Array.from({ length: lignes }, (_, i) => (
        <li key={i} className={`${hauteur} animate-pulse rounded-2xl bg-ink/8`} />
      ))}
    </ul>
  );
}

function Erreur({ message, onRetry }) {
  return (
    <div className="mt-5 space-y-4">
      <p role="alert" className={messageErreur}>
        {message}
      </p>
      <Button variant="secondary" onClick={onRetry}>
        Réessayer
      </Button>
    </div>
  );
}

const APRES_MODERATION = {
  approuvee: "approuvée : elle est en ligne.",
  refusee: "refusée : elle n'apparaît plus dans le catalogue.",
  en_attente: "remise en attente.",
};

function Statut({ children }) {
  return children ? (
    <p role="status" className={`${messageSucces} mt-5`}>
      {children}
    </p>
  ) : null;
}

function Vide({ children }) {
  return <p className="mt-5 rounded-2xl border border-dashed border-ink/15 p-6 text-muted">{children}</p>;
}

export default function DashboardPage() {
  const statsReq = useFetch("/admin/stats");
  const [carFiltre, setCarFiltre] = useState("en_attente");
  const carsReq = useFetch(`/admin/cars${carFiltre ? `?statut=${carFiltre}` : ""}`);
  const [plainteFiltre, setPlainteFiltre] = useState("ouverte");
  const complaintsReq = useFetch(`/complaints${plainteFiltre ? `?statut=${plainteFiltre}` : ""}`);
  const usersReq = useFetch("/admin/users");
  const reviewsReq = useFetch("/reviews");
  const [roleFiltre, setRoleFiltre] = useState("tous");
  const [pendingId, setPendingId] = useState(null);
  const [actionError, setActionError] = useState({ id: null, message: "" });
  const [msgVoitures, setMsgVoitures] = useState("");
  const [msgPlaintes, setMsgPlaintes] = useState("");
  const [msgComptes, setMsgComptes] = useState("");
  const [msgAvis, setMsgAvis] = useState("");
  // Confirmations : voiture à supprimer, compte à suspendre (une seule modale ouverte à la fois).
  const [aSupprimer, setASupprimer] = useState(null);
  const [aSuspendre, setASuspendre] = useState(null);
  const [avisASupprimer, setAvisASupprimer] = useState(null);
  const [confirmation, setConfirmation] = useState({ loading: false, error: "" });

  const stats = statsReq.data?.stats;
  const reviews = reviewsReq.data?.reviews || [];
  const cars = carsReq.data?.cars || [];
  const complaints = complaintsReq.data?.complaints || [];
  const users = useMemo(() => usersReq.data?.users || [], [usersReq.data]);
  const usersVisibles = useMemo(
    () =>
      roleFiltre === "tous"
        ? users
        : roleFiltre === "suspendus"
          ? users.filter((u) => u.suspendu)
          : users.filter((u) => u.role === roleFiltre),
    [users, roleFiltre]
  );

  // Les actions mettent à jour la liste localement puis rafraîchissent les chiffres.
  async function run(id, action) {
    setPendingId(id);
    setActionError({ id: null, message: "" });
    try {
      await action();
    } catch (err) {
      setActionError({ id, message: err.message });
    } finally {
      setPendingId(null);
    }
  }

  // Un élément qui ne correspond plus au filtre affiché quitte la liste ; un message dit où il est passé.
  const remplacer = (liste, maj, filtre) =>
    filtre && maj.statut !== filtre ? liste.filter((x) => x._id !== maj._id) : liste.map((x) => (x._id === maj._id ? maj : x));

  const moderer = (car, statut) =>
    run(car._id, async () => {
      const { car: maj } = await apiRequest(`/admin/cars/${car._id}/statut`, { method: "PATCH", body: { statut } });
      carsReq.setData((d) => ({ cars: remplacer(d.cars, maj, carFiltre) }));
      setMsgVoitures(`${maj.marque} ${maj.modele} ${APRES_MODERATION[maj.statut]}`);
      statsReq.reload();
    });

  function ouvrirConfirmation(setter, item) {
    setConfirmation({ loading: false, error: "" });
    setter(item);
  }

  // Les modales gardent l'erreur affichée (409 : voiture louée) et restent ouvertes.
  async function confirmer(action) {
    setConfirmation({ loading: true, error: "" });
    try {
      await action();
      setConfirmation({ loading: false, error: "" });
    } catch (err) {
      setConfirmation({ loading: false, error: err.message });
    }
  }

  const supprimerVoiture = () =>
    confirmer(async () => {
      const car = aSupprimer;
      const { demandesRefusees } = await apiRequest(`/admin/cars/${car._id}`, { method: "DELETE" });
      carsReq.setData((d) => ({ cars: d.cars.filter((c) => c._id !== car._id) }));
      setMsgVoitures(
        `${car.marque} ${car.modele} supprimée.` +
          (demandesRefusees ? ` ${pluriel(demandesRefusees, "demande en attente refusée", "demandes en attente refusées")}.` : "")
      );
      setASupprimer(null);
      statsReq.reload();
    });

  // La liste des comptes et celle des voitures (agence suspendue) changent toutes deux.
  const majCompte = (user, suspendu) =>
    apiRequest(`/admin/users/${user._id}/suspension`, { method: "PATCH", body: { suspendu } }).then(({ user: maj, demandes }) => {
      usersReq.setData((d) => ({ users: d.users.map((u) => (u._id === maj._id ? maj : u)) }));
      let msg = suspendu ? `Compte de ${maj.nom} suspendu.` : `Compte de ${maj.nom} réactivé.`;
      if (suspendu && maj.role === "agence") msg += " Ses voitures sont retirées du catalogue.";
      if (!suspendu && maj.role === "agence") msg += " Ses voitures approuvées sont de nouveau en ligne.";
      if (demandes)
        msg += maj.role === "client"
          ? ` ${pluriel(demandes, "demande en attente annulée", "demandes en attente annulées")}.`
          : ` ${pluriel(demandes, "demande en attente refusée", "demandes en attente refusées")}.`;
      setMsgComptes(msg);
      statsReq.reload();
      if (maj.role === "agence") carsReq.reload();
    });

  const supprimerAvis = () =>
    confirmer(async () => {
      const avis = avisASupprimer;
      await deleteReview(avis._id);
      reviewsReq.setData((d) => ({ reviews: d.reviews.filter((r) => r._id !== avis._id) }));
      setMsgAvis(`Avis de ${avis.client?.nom || "ce client"} supprimé.`);
      setAvisASupprimer(null);
    });

  const suspendreCompte = () =>
    confirmer(async () => {
      await majCompte(aSuspendre, true);
      setASuspendre(null);
    });

  const majPlainte = (complaint, body) =>
    apiRequest(`/complaints/${complaint._id}`, { method: "PATCH", body }).then(({ complaint: maj }) => {
      complaintsReq.setData((d) => ({ complaints: remplacer(d.complaints, maj, plainteFiltre) }));
      const client = maj.client?.nom || "le client";
      setMsgPlaintes(
        maj.statut === "resolue"
          ? `Réponse envoyée à ${client}. La réclamation est close (filtre « Résolues »).`
          : `Réclamation de ${client} rouverte (filtre « Ouvertes »).`
      );
      statsReq.reload();
    });

  // Accès d'un compte : badge, action (jamais sur un administrateur) et erreur éventuelle.
  const badgeAcces = (u) => (u.suspendu ? <Badge tone="danger">Suspendu</Badge> : <Badge tone="ok">Actif</Badge>);
  const actionCompte = (u) =>
    u.role === "admin" ? null : u.suspendu ? (
      <Button variant="secondary" size="sm" loading={pendingId === u._id} onClick={() => run(u._id, () => majCompte(u, false))}>
        Réactiver
      </Button>
    ) : (
      <Button variant="danger" size="sm" onClick={() => ouvrirConfirmation(setASuspendre, u)}>
        Suspendre
      </Button>
    );
  const erreurCompte = (u) =>
    actionError.id === u._id && (
      <p role="alert" className="mt-1 text-sm text-danger">
        {actionError.message}
      </p>
    );

  return (
    <div className="relative">
      <AnimatedBackground image={dashboardBg} strength="fort" />
      <div className={`${wrap} pt-28 pb-20`}>
        <h1 className={titrePage}>Tableau de bord</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Les voitures et réclamations qui attendent une décision, puis l'activité de la plateforme.
        </p>

        {/* ---------- Chiffres ---------- */}
        {statsReq.loading && !stats ? (
          <div className="mt-10 grid gap-5 lg:grid-cols-3" aria-hidden="true">
            <div className="h-96 animate-pulse rounded-2xl bg-ink/8 lg:col-span-2" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              <div className="h-36 animate-pulse rounded-2xl bg-ink/8" />
              <div className="h-36 animate-pulse rounded-2xl bg-ink/8" />
            </div>
          </div>
        ) : statsReq.error && !stats ? (
          <Erreur message={statsReq.error} onRetry={statsReq.reload} />
        ) : (
          stats && (
            <div className={`mt-10 grid gap-5 transition-opacity lg:grid-cols-3 ${statsReq.loading ? "opacity-70" : ""}`}>
              <Card className="p-6 sm:p-7 lg:col-span-2 lg:row-span-2">
                <h2 className="text-sm font-medium text-ink/80">Chiffre d'affaires confirmé</h2>
                <p className="mt-2 font-stretch-semi-expanded text-5xl font-bold tracking-tight sm:text-6xl">
                  {formatPrix(stats.revenue)}
                </p>
                <p className="mt-2 text-sm text-muted">
                  Réservations confirmées, par mois de départ, sur les six derniers mois.
                </p>
                <RevenueChart data={stats.revenuParMois} />
              </Card>

              <div className="grid gap-5 sm:grid-cols-2 lg:col-span-1 lg:row-span-2 lg:grid-cols-1">
                <StatCard
                  label="Voitures à valider"
                  value={formatNombre(stats.cars.en_attente)}
                  detail={`${stats.cars.approuvee} en ligne, ${pluriel(stats.cars.refusee, "refusée")}`}
                  icon={ClipboardCheck}
                  alerte={stats.cars.en_attente > 0}
                  href="#moderation"
                />
                <StatCard
                  label="Réclamations ouvertes"
                  value={formatNombre(stats.reclamationsOuvertes)}
                  detail={stats.reclamationsOuvertes ? "Un client attend une réponse." : "Aucune en attente."}
                  icon={MessageSquareWarning}
                  alerte={stats.reclamationsOuvertes > 0}
                  href="#reclamations"
                />
                <StatCard
                  label="Réservations"
                  value={formatNombre(stats.bookings.total)}
                  detail={`${stats.bookings.confirmee} confirmées, ${stats.bookings.en_attente} en attente`}
                  icon={CalendarCheck}
                />
                <StatCard
                  label="Comptes"
                  value={formatNombre(stats.users.total)}
                  detail={
                    `${pluriel(stats.users.client, "client")}, ${pluriel(stats.users.agence, "agence")}` +
                    (stats.users.suspendus ? `, ${pluriel(stats.users.suspendus, "suspendu")}` : "")
                  }
                  icon={Users}
                  href="#comptes"
                />
              </div>
            </div>
          )
        )}

        {/* ---------- Modération des voitures ---------- */}
        <section id="moderation" aria-labelledby="titre-moderation" className="mt-16 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="titre-moderation" className={titreSection}>
                Modération des voitures
              </h2>
              <p className="mt-1 text-sm text-muted">Une voiture n'apparaît dans le catalogue qu'une fois approuvée.</p>
            </div>
            <Chips
              label="Filtrer les voitures par statut"
              value={carFiltre}
              onChange={(v) => {
                setCarFiltre(v);
                setMsgVoitures("");
              }}
              options={[
                { value: "en_attente", label: "À valider", count: stats?.cars.en_attente },
                { value: "approuvee", label: "En ligne", count: stats?.cars.approuvee },
                { value: "refusee", label: "Refusées", count: stats?.cars.refusee },
                { value: "", label: "Toutes", count: stats?.cars.total },
              ]}
            />
          </div>

          <Statut>{msgVoitures}</Statut>
          {carsReq.loading && !carsReq.data ? (
            <Chargement />
          ) : carsReq.error ? (
            <Erreur message={carsReq.error} onRetry={carsReq.reload} />
          ) : cars.length === 0 ? (
            <Vide>{carFiltre === "en_attente" ? "Rien à valider : toutes les annonces ont été traitées." : "Aucune voiture dans cette catégorie."}</Vide>
          ) : (
            <ul aria-busy={carsReq.loading} className={`mt-5 space-y-4 transition-opacity ${carsReq.loading ? "opacity-60" : ""}`}>
              {cars.map((car) => {
                const image = firstCarImage(car);
                const busy = pendingId === car._id;
                return (
                  <Card as="li" key={car._id} className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
                    <div className="aspect-[3/2] w-full shrink-0 overflow-hidden rounded-xl bg-ink/5 sm:w-44">
                      {image ? (
                        <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="grid h-full place-items-center text-muted">
                          <CarFront className="size-8" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <h3 className="font-stretch-semi-expanded text-lg font-bold tracking-tight">
                          {car.marque} {car.modele}
                        </h3>
                        <Badge statut={car.statut} />
                        {car.owner?.suspendu && <Badge tone="danger">Agence suspendue</Badge>}
                      </div>
                      <p className="mt-1 text-sm text-ink/80">
                        {car.owner?.nom || "Agence supprimée"}, {car.ville}, {car.annee}, {formatPrix(car.prixParJour)} par jour
                      </p>
                      {car.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{car.description}</p>}
                      <p className="mt-2 text-xs text-muted">Modifiée le {formatDate(car.updatedAt)}</p>
                    </div>
                    <div className="flex flex-wrap items-start gap-2 sm:w-52 sm:flex-col sm:items-stretch">
                      {car.statut !== "approuvee" && (
                        <Button size="sm" loading={busy} onClick={() => moderer(car, "approuvee")}>
                          Approuver
                        </Button>
                      )}
                      {car.statut === "en_attente" && (
                        <Button variant="danger" size="sm" disabled={busy} onClick={() => moderer(car, "refusee")}>
                          Refuser
                        </Button>
                      )}
                      {car.statut === "approuvee" && (
                        <>
                          <Button variant="secondary" size="sm" to={`/voitures/${car._id}`}>
                            Voir l'annonce
                          </Button>
                          <Button variant="danger" size="sm" loading={busy} onClick={() => moderer(car, "refusee")}>
                            Retirer du catalogue
                          </Button>
                        </>
                      )}
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => ouvrirConfirmation(setASupprimer, car)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                        Supprimer
                      </Button>
                      {actionError.id === car._id && (
                        <p role="alert" className="text-sm text-danger">
                          {actionError.message}
                        </p>
                      )}
                    </div>
                  </Card>
                );
              })}
            </ul>
          )}
        </section>

        {/* ---------- Réclamations ---------- */}
        <section id="reclamations" aria-labelledby="titre-reclamations" className="mt-16 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="titre-reclamations" className={titreSection}>
                Réclamations
              </h2>
              <p className="mt-1 text-sm text-muted">Répondre clôt la réclamation ; le client voit la réponse aussitôt.</p>
            </div>
            <Chips
              label="Filtrer les réclamations"
              value={plainteFiltre}
              onChange={(v) => {
                setPlainteFiltre(v);
                setMsgPlaintes("");
              }}
              options={[
                { value: "ouverte", label: "Ouvertes", count: stats?.reclamationsOuvertes },
                { value: "resolue", label: "Résolues" },
                { value: "", label: "Toutes" },
              ]}
            />
          </div>

          <Statut>{msgPlaintes}</Statut>
          {complaintsReq.loading && !complaintsReq.data ? (
            <Chargement hauteur="h-40" lignes={2} />
          ) : complaintsReq.error ? (
            <Erreur message={complaintsReq.error} onRetry={complaintsReq.reload} />
          ) : complaints.length === 0 ? (
            <Vide>{plainteFiltre === "ouverte" ? "Aucune réclamation ouverte." : "Aucune réclamation dans cette catégorie."}</Vide>
          ) : (
            <ul aria-busy={complaintsReq.loading} className={`mt-5 grid gap-4 transition-opacity lg:grid-cols-2 ${complaintsReq.loading ? "opacity-60" : ""}`}>
              {complaints.map((c) => {
                const booking = c.booking;
                return (
                  <Card as="li" key={c._id} className="flex flex-col p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{c.client?.nom || "Client supprimé"}</p>
                        {c.client?.email && (
                          <a href={`mailto:${c.client.email}`} className="text-sm text-ink/70 hover:text-ink">
                            {c.client.email}
                          </a>
                        )}
                      </div>
                      <Badge statut={c.statut} />
                    </div>
                    <p className="mt-3 text-sm text-muted">
                      {booking?.car ? `${booking.car.marque} ${booking.car.modele}` : "Voiture supprimée"}
                      {booking && `, ${formatPeriode(booking.dateDebut, booking.dateFin)}`}
                      {`, envoyée le ${formatDate(c.createdAt)}`}
                    </p>
                    <p className="mt-3 leading-relaxed text-ink/90">{c.message}</p>

                    <div className="mt-5 border-t border-ink/10 pt-4">
                      {c.statut === "ouverte" ? (
                        <ReplyForm initial={c.reponse} onSubmit={(reponse) => majPlainte(c, { reponse, statut: "resolue" })} />
                      ) : (
                        <div className="space-y-3">
                          {c.reponse && (
                            <div className="rounded-xl border-l-2 border-accent bg-ink/5 p-4 text-sm">
                              <p className="font-semibold">Réponse envoyée</p>
                              <p className="mt-1 leading-relaxed text-ink/85">{c.reponse}</p>
                            </div>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={pendingId === c._id}
                            onClick={() => run(c._id, () => majPlainte(c, { statut: "ouverte" }))}
                          >
                            Rouvrir la réclamation
                          </Button>
                          {actionError.id === c._id && (
                            <p role="alert" className="text-sm text-danger">
                              {actionError.message}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </ul>
          )}
        </section>

        {/* ---------- Avis ---------- */}
        <section id="avis" aria-labelledby="titre-avis" className="mt-16 scroll-mt-24">
          <h2 id="titre-avis" className={titreSection}>
            Avis des clients{reviewsReq.data ? ` (${reviews.length})` : ""}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Publiés sur la page de chaque voiture. Supprimez un avis injurieux ou hors sujet.
          </p>

          <Statut>{msgAvis}</Statut>
          {reviewsReq.loading && !reviewsReq.data ? (
            <Chargement hauteur="h-24" lignes={2} />
          ) : reviewsReq.error ? (
            <Erreur message={reviewsReq.error} onRetry={reviewsReq.reload} />
          ) : reviews.length === 0 ? (
            <Vide>Aucun avis pour l'instant.</Vide>
          ) : (
            <ul className="mt-5 grid gap-4 lg:grid-cols-2">
              {reviews.map((r) => (
                <Card as="li" key={r._id} className="flex flex-col p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{r.client?.nom || "Client supprimé"}</p>
                      <p className="text-sm text-muted">
                        {r.car ? `${r.car.marque} ${r.car.modele}` : "Voiture supprimée"}, le {formatDate(r.createdAt)}
                      </p>
                    </div>
                    <Stars note={r.note} />
                  </div>
                  {r.commentaire ? (
                    <p className="mt-3 flex-1 leading-relaxed text-ink/90">{r.commentaire}</p>
                  ) : (
                    <p className="mt-3 flex-1 text-sm text-muted">Note sans commentaire.</p>
                  )}
                  <div className="mt-4">
                    <Button variant="ghost" size="sm" className="-ml-3" onClick={() => ouvrirConfirmation(setAvisASupprimer, r)}>
                      <Trash2 className="size-4" aria-hidden="true" />
                      Supprimer l'avis
                    </Button>
                  </div>
                </Card>
              ))}
            </ul>
          )}
        </section>

        {/* ---------- Comptes ---------- */}
        <section id="comptes" aria-labelledby="titre-comptes" className="mt-16 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="titre-comptes" className={titreSection}>
              Comptes ({usersVisibles.length})
            </h2>
            <Chips
              label="Filtrer les comptes"
              value={roleFiltre}
              onChange={(v) => {
                setRoleFiltre(v);
                setMsgComptes("");
              }}
              options={ROLES}
            />
          </div>

          <Statut>{msgComptes}</Statut>

          {usersReq.loading && !usersReq.data ? (
            <Chargement hauteur="h-12" lignes={5} />
          ) : usersReq.error ? (
            <Erreur message={usersReq.error} onRetry={usersReq.reload} />
          ) : usersVisibles.length === 0 ? (
            <Vide>{roleFiltre === "suspendus" ? "Aucun compte suspendu." : "Aucun compte pour ce rôle."}</Vide>
          ) : (
            <>
              {/* Téléphone et tablette : une carte par compte, l'action reste visible sans défilement horizontal. */}
              <ul className="mt-5 space-y-3 lg:hidden">
                {usersVisibles.map((u) => (
                  <Card as="li" key={u._id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{u.nom}</p>
                        <p className="truncate text-sm text-ink/80">{u.email}</p>
                      </div>
                      {badgeAcces(u)}
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      {ROLE_LABELS[u.role]} depuis le {formatDate(u.createdAt)}
                      {u.telephone && <span className="tabular-nums">, {u.telephone}</span>}
                    </p>
                    {u.role !== "admin" && <div className="mt-3">{actionCompte(u)}</div>}
                    {erreurCompte(u)}
                  </Card>
                ))}
              </ul>

              <Card className="mt-5 hidden lg:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink/10 text-muted">
                      <th scope="col" className="px-5 py-3 font-medium">Nom</th>
                      <th scope="col" className="px-5 py-3 font-medium">E-mail</th>
                      <th scope="col" className="px-5 py-3 font-medium">Rôle</th>
                      <th scope="col" className="px-5 py-3 font-medium">Téléphone</th>
                      <th scope="col" className="px-5 py-3 font-medium">Inscription</th>
                      <th scope="col" className="px-5 py-3 font-medium">Accès</th>
                      <th scope="col" className="px-5 py-3">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersVisibles.map((u) => (
                      <tr key={u._id} className="border-b border-ink/5 last:border-0 hover:bg-ink/3">
                        <td className="px-5 py-3 font-medium">{u.nom}</td>
                        <td className="px-5 py-3 text-ink/80">{u.email}</td>
                        <td className="px-5 py-3">{ROLE_LABELS[u.role]}</td>
                        <td className="px-5 py-3 text-ink/80 tabular-nums">{u.telephone || "Non renseigné"}</td>
                        <td className="px-5 py-3 text-ink/80 tabular-nums">{formatDate(u.createdAt)}</td>
                        <td className="px-5 py-3">{badgeAcces(u)}</td>
                        <td className="px-5 py-2 text-right">
                          {actionCompte(u)}
                          {erreurCompte(u)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </>
          )}
        </section>
      </div>

      <Modal
        open={Boolean(aSupprimer)}
        onClose={() => setASupprimer(null)}
        title="Supprimer cette voiture ?"
        description={aSupprimer ? `${aSupprimer.marque} ${aSupprimer.modele}, ${aSupprimer.owner?.nom || "agence supprimée"}` : undefined}
      >
        <p className="text-ink/85">
          La suppression est définitive. Les demandes en attente sont refusées ; les locations passées restent dans
          l'historique des clients. Une voiture louée en ce moment ou bientôt ne peut pas être supprimée : retirez-la
          plutôt du catalogue.
        </p>
        {confirmation.error && <p role="alert" className={`${messageErreur} mt-4`}>{confirmation.error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setASupprimer(null)}>
            Garder la voiture
          </Button>
          <Button variant="danger" loading={confirmation.loading} onClick={supprimerVoiture}>
            Supprimer la voiture
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(avisASupprimer)}
        onClose={() => setAvisASupprimer(null)}
        title="Supprimer cet avis ?"
        description={
          avisASupprimer
            ? `${avisASupprimer.client?.nom || "Client supprimé"}, ${avisASupprimer.car ? `${avisASupprimer.car.marque} ${avisASupprimer.car.modele}` : "voiture supprimée"}`
            : undefined
        }
      >
        <p className="text-ink/85">L'avis disparaît de la page de la voiture et la note moyenne est recalculée. Cette action est définitive.</p>
        {confirmation.error && <p role="alert" className={`${messageErreur} mt-4`}>{confirmation.error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setAvisASupprimer(null)}>
            Garder l'avis
          </Button>
          <Button variant="danger" loading={confirmation.loading} onClick={supprimerAvis}>
            Supprimer l'avis
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(aSuspendre)}
        onClose={() => setASuspendre(null)}
        title={aSuspendre ? `Suspendre ${aSuspendre.nom} ?` : ""}
        description={aSuspendre ? `${ROLE_LABELS[aSuspendre.role]}, ${aSuspendre.email}` : undefined}
      >
        <p className="text-ink/85">{aSuspendre && EFFETS_SUSPENSION[aSuspendre.role]}</p>
        <p className="mt-3 text-sm text-muted">Vous pourrez réactiver le compte à tout moment depuis cette liste.</p>
        {confirmation.error && <p role="alert" className={`${messageErreur} mt-4`}>{confirmation.error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setASuspendre(null)}>
            Annuler
          </Button>
          <Button variant="danger" loading={confirmation.loading} onClick={suspendreCompte}>
            Suspendre le compte
          </Button>
        </div>
      </Modal>
    </div>
  );
}
