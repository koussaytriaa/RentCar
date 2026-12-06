import { useMemo, useState } from "react";
import { CalendarCheck, CarFront, ClipboardCheck, MessageSquareWarning, Users } from "lucide-react";
import AnimatedBackground from "../components/layout/AnimatedBackground";
import ReplyForm from "../components/forms/ReplyForm";
import RevenueChart from "../components/RevenueChart";
import StatCard from "../components/StatCard";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Chips from "../components/ui/Chips";
import useFetch from "../hooks/useFetch";
import { apiRequest } from "../lib/api";
import { ROLE_LABELS } from "../lib/constants";
import { firstCarImage } from "../lib/images";
import { formatDate, formatNombre, formatPeriode, formatPrix, pluriel } from "../lib/format";
import { messageErreur, messageSucces, titrePage, titreSection, wrap } from "../styles";
import dashboardBg from "../assets/dashboard.webp";

const ROLES = [
  { value: "tous", label: "Tous" },
  { value: "client", label: "Clients" },
  { value: "agence", label: "Agences" },
  { value: "admin", label: "Administrateurs" },
];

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
  const [roleFiltre, setRoleFiltre] = useState("tous");
  const [pendingId, setPendingId] = useState(null);
  const [actionError, setActionError] = useState({ id: null, message: "" });
  const [msgVoitures, setMsgVoitures] = useState("");
  const [msgPlaintes, setMsgPlaintes] = useState("");

  const stats = statsReq.data?.stats;
  const cars = carsReq.data?.cars || [];
  const complaints = complaintsReq.data?.complaints || [];
  const users = useMemo(() => usersReq.data?.users || [], [usersReq.data]);
  const usersVisibles = useMemo(
    () => (roleFiltre === "tous" ? users : users.filter((u) => u.role === roleFiltre)),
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
                  detail={`${pluriel(stats.users.client, "client")}, ${pluriel(stats.users.agence, "agence")}`}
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

        {/* ---------- Comptes ---------- */}
        <section id="comptes" aria-labelledby="titre-comptes" className="mt-16 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="titre-comptes" className={titreSection}>
              Comptes ({usersVisibles.length})
            </h2>
            <Chips label="Filtrer les comptes par rôle" value={roleFiltre} onChange={setRoleFiltre} options={ROLES} />
          </div>

          {usersReq.loading && !usersReq.data ? (
            <Chargement hauteur="h-12" lignes={5} />
          ) : usersReq.error ? (
            <Erreur message={usersReq.error} onRetry={usersReq.reload} />
          ) : usersVisibles.length === 0 ? (
            <Vide>Aucun compte pour ce rôle.</Vide>
          ) : (
            <Card className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink/10 text-muted">
                    <th scope="col" className="px-5 py-3 font-medium">Nom</th>
                    <th scope="col" className="px-5 py-3 font-medium">E-mail</th>
                    <th scope="col" className="px-5 py-3 font-medium">Rôle</th>
                    <th scope="col" className="px-5 py-3 font-medium">Téléphone</th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">Inscription</th>
                  </tr>
                </thead>
                <tbody>
                  {usersVisibles.map((u) => (
                    <tr key={u._id} className="border-b border-ink/5 last:border-0 hover:bg-ink/3">
                      <td className="px-5 py-3 font-medium">{u.nom}</td>
                      <td className="px-5 py-3 text-ink/80">{u.email}</td>
                      <td className="px-5 py-3">{ROLE_LABELS[u.role]}</td>
                      <td className="px-5 py-3 text-ink/80 tabular-nums">{u.telephone || "Non renseigné"}</td>
                      <td className="px-5 py-3 text-right text-ink/80 tabular-nums">{formatDate(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
