import { useMemo, useState } from "react";
import { CalendarDays, Inbox, Mail, Phone } from "lucide-react";
import AnimatedBackground from "../components/layout/AnimatedBackground";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Chips from "../components/ui/Chips";
import Modal from "../components/ui/Modal";
import useFetch from "../hooks/useFetch";
import { apiRequest } from "../lib/api";
import { firstCarImage } from "../lib/images";
import { formatPeriode, formatPrix, joursEntre, pluriel } from "../lib/format";
import { messageErreur, titrePage, wrap } from "../styles";

const FILTRES = [
  { value: "en_attente", label: "À traiter", test: (b) => b.statut === "en_attente" },
  { value: "confirmee", label: "Confirmées", test: (b) => b.statut === "confirmee" },
  { value: "closes", label: "Refusées et annulées", test: (b) => ["refusee", "annulee"].includes(b.statut) },
  { value: "toutes", label: "Toutes", test: () => true },
];

export default function AgencyBookingsPage() {
  const { data, setData, loading, error, reload } = useFetch("/bookings/agence");
  const [filtre, setFiltre] = useState("en_attente");
  const [pendingId, setPendingId] = useState(null);
  const [actionError, setActionError] = useState({ id: null, message: "" });
  const [aRefuser, setARefuser] = useState(null);

  const bookings = useMemo(() => data?.bookings || [], [data]);
  const compte = useMemo(
    () => Object.fromEntries(FILTRES.map((f) => [f.value, bookings.filter(f.test).length])),
    [bookings]
  );
  const visibles = useMemo(
    () => bookings.filter(FILTRES.find((f) => f.value === filtre).test),
    [bookings, filtre]
  );
  const revenu = useMemo(
    () => bookings.filter((b) => b.statut === "confirmee").reduce((sum, b) => sum + b.prixTotal, 0),
    [bookings]
  );

  async function decide(booking, statut) {
    setPendingId(booking._id);
    setActionError({ id: null, message: "" });
    try {
      const { booking: maj } = await apiRequest(`/bookings/${booking._id}/statut`, {
        method: "PATCH",
        body: { statut },
      });
      setData((d) => ({ bookings: d.bookings.map((b) => (b._id === maj._id ? maj : b)) }));
      setARefuser(null);
    } catch (err) {
      setActionError({ id: booking._id, message: err.message });
      setARefuser(null);
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="relative">
      <AnimatedBackground strength="fort" />
      <div className={`${wrap} pt-28 pb-20`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className={titrePage}>Demandes de réservation</h1>
            <p className="mt-2 text-muted">
              {loading
                ? "Chargement…"
                : `${pluriel(compte.en_attente || 0, "demande")} à traiter, ${formatPrix(revenu)} de locations confirmées.`}
            </p>
          </div>
          <Button variant="secondary" to="/agence">
            Gérer ma flotte
          </Button>
        </div>

        <div className="mt-8">
          <Chips
            label="Filtrer les réservations"
            value={filtre}
            onChange={setFiltre}
            options={FILTRES.map((f) => ({ value: f.value, label: f.label, count: compte[f.value] || 0 }))}
          />
        </div>

        {loading ? (
          <ul className="mt-8 space-y-4" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="h-36 animate-pulse rounded-2xl bg-ink/8" />
            ))}
          </ul>
        ) : error ? (
          <div className="mt-8 space-y-4">
            <p role="alert" className={messageErreur}>
              {error}
            </p>
            <Button variant="secondary" onClick={reload}>
              Réessayer
            </Button>
          </div>
        ) : visibles.length === 0 ? (
          <div className="mt-8 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-ink/15 p-8">
            <Inbox className="size-8 text-muted" aria-hidden="true" />
            <p className="font-stretch-semi-expanded text-lg font-bold">
              {filtre === "en_attente" ? "Aucune demande en attente." : "Rien dans cette catégorie."}
            </p>
            <p className="text-muted">Les nouvelles demandes des clients apparaissent ici dès leur envoi.</p>
          </div>
        ) : (
          <ul className="mt-8 space-y-4">
            {visibles.map((b) => {
              const image = firstCarImage(b.car);
              return (
                <Card as="li" key={b._id} className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-center">
                  <div className="flex items-center gap-4">
                    <div className="aspect-[3/2] w-24 shrink-0 overflow-hidden rounded-xl bg-ink/5">
                      {image && <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <h2 className="truncate font-stretch-semi-expanded text-lg font-bold tracking-tight">
                          {b.car ? `${b.car.marque} ${b.car.modele}` : "Voiture supprimée"}
                        </h2>
                        <Badge statut={b.statut} />
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-ink/80">
                        <CalendarDays className="size-4 text-muted" aria-hidden="true" />
                        {formatPeriode(b.dateDebut, b.dateFin)} ({pluriel(joursEntre(b.dateDebut, b.dateFin), "jour")})
                      </p>
                    </div>
                  </div>

                  <div className="text-sm">
                    <p className="font-semibold">{b.client?.nom || "Client supprimé"}</p>
                    {b.client?.email && (
                      <a href={`mailto:${b.client.email}`} className="mt-1 flex items-center gap-1.5 text-ink/75 hover:text-ink">
                        <Mail className="size-4 text-muted" aria-hidden="true" />
                        {b.client.email}
                      </a>
                    )}
                    {b.client?.telephone && (
                      <p className="mt-1 flex items-center gap-1.5 text-ink/75">
                        <Phone className="size-4 text-muted" aria-hidden="true" />
                        {b.client.telephone}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 lg:items-end">
                    <p className="font-stretch-semi-expanded text-xl font-extrabold tabular-nums">{formatPrix(b.prixTotal)}</p>
                    {b.statut === "en_attente" && (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" loading={pendingId === b._id} onClick={() => decide(b, "confirmee")}>
                          Confirmer
                        </Button>
                        <Button variant="danger" size="sm" disabled={pendingId === b._id} onClick={() => setARefuser(b)}>
                          Refuser
                        </Button>
                      </div>
                    )}
                    {actionError.id === b._id && (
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
      </div>

      <Modal
        open={Boolean(aRefuser)}
        onClose={() => setARefuser(null)}
        title="Refuser cette demande ?"
        description={
          aRefuser ? `${aRefuser.client?.nom}, ${formatPeriode(aRefuser.dateDebut, aRefuser.dateFin)}` : undefined
        }
      >
        <p className="text-ink/85">Le client voit la demande refusée et les dates redeviennent libres.</p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setARefuser(null)}>
            Retour
          </Button>
          <Button variant="danger" loading={pendingId === aRefuser?._id} onClick={() => decide(aRefuser, "refusee")}>
            Refuser la demande
          </Button>
        </div>
      </Modal>
    </div>
  );
}
