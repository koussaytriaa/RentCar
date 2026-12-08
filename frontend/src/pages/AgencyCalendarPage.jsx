import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import CarCell from "../components/CarCell";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton from "../components/ui/Skeleton";
import useFetch from "../hooks/useFetch";
import { formatPeriode } from "../lib/format";
import { panneau } from "../styles";

// Calendrier du mois : une ligne par voiture, une colonne par jour.
// Chaque réservation est une barre de son jour de départ à son jour de retour (exclu,
// la voiture est rendue ce jour-là). Confirmée = barre pleine, en attente = barre hachurée,
// et le statut est aussi écrit dans le libellé (jamais la couleur seule).

const DAY_MS = 24 * 60 * 60 * 1000;
const moisLong = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const jourCourt = new Intl.DateTimeFormat("fr-FR", { weekday: "narrow", timeZone: "UTC" });

const moisCourant = () => new Date().toISOString().slice(0, 7);
// "2026-12" + 1 → "2027-01"
function decaler(mois, n) {
  const d = new Date(`${mois}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

const STYLE_BARRE = {
  confirmee: "bg-serie text-on-accent",
  // Hachures : l'en attente se distingue de la confirmée même sans percevoir la couleur.
  en_attente:
    "border border-serie bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--serie)_28%,transparent)_0_6px,transparent_6px_11px)] text-ink",
};

export default function AgencyCalendarPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [auj] = useState(() => new Date()); // date du jour, lue une fois (trait « aujourd'hui »)
  const demande = searchParams.get("mois");
  const mois = /^\d{4}-\d{2}$/.test(demande || "") ? demande : moisCourant();
  const { data, loading, error, reload } = useFetch(`/bookings/agence/calendrier?mois=${mois}`);

  const debutMois = new Date(`${mois}-01T00:00:00Z`);
  const nbJours = new Date(Date.UTC(debutMois.getUTCFullYear(), debutMois.getUTCMonth() + 1, 0)).getUTCDate();
  const jours = Array.from({ length: nbJours }, (_, i) => new Date(debutMois.getTime() + i * DAY_MS));
  const indexAujourdhui =
    auj.getFullYear() === debutMois.getUTCFullYear() && auj.getMonth() === debutMois.getUTCMonth() ? auj.getDate() : 0;

  const allerA = (m) => setSearchParams(m === moisCourant() ? {} : { mois: m });
  const colonnes = { gridTemplateColumns: `repeat(${nbJours}, minmax(1.75rem, 1fr))` };

  // Colonne de début et de fin (exclue) d'une réservation, coupée aux bords du mois.
  function position(b) {
    const debut = Math.max(0, Math.round((new Date(b.dateDebut) - debutMois) / DAY_MS));
    const fin = Math.min(nbJours, Math.round((new Date(b.dateFin) - debutMois) / DAY_MS));
    return { gridColumn: `${debut + 1} / ${Math.max(fin, debut + 1) + 1}` };
  }

  const reservations = data?.bookings || [];

  // Réservations d'une voiture rangées en « couloirs » : deux demandes en attente
  // sur les mêmes dates s'affichent l'une sous l'autre au lieu de se recouvrir.
  function parVoiture(carId) {
    const finsDesCouloirs = [];
    return reservations
      .filter((b) => b.car === carId)
      .sort((a, b) => new Date(a.dateDebut) - new Date(b.dateDebut))
      .map((b) => {
        let couloir = finsDesCouloirs.findIndex((fin) => fin <= new Date(b.dateDebut));
        if (couloir === -1) couloir = finsDesCouloirs.length;
        finsDesCouloirs[couloir] = new Date(b.dateFin);
        return { ...b, couloir };
      });
  }
  const occupation = reservations.filter((b) => b.statut === "confirmee").length;

  let contenu;
  if (error && !data) contenu = <ErrorState message={error} onRetry={reload} />;
  else if (loading && !data) contenu = <Skeleton className="h-96 rounded-2xl" />;
  else if (data.cars.length === 0)
    contenu = (
      <div className={panneau}>
        <EmptyState icon={CalendarDays} titre="Aucune voiture" texte="Ajoutez une voiture pour suivre ses réservations ici." action={<Button size="sm" to="/agence/voitures?nouvelle=1">Ajouter une voiture</Button>} />
      </div>
    );
  else
    contenu = (
      <section aria-label={`Réservations de ${moisLong.format(debutMois)}`} className={`${panneau} overflow-hidden`}>
        {/* Le calendrier défile horizontalement dans sa boîte sur petit écran. */}
        <div className={`relative overflow-x-auto ${loading ? "opacity-60" : ""}`}>
          <div className="min-w-[66rem]">
            {/* En-tête : jours du mois */}
            <div className="flex border-b border-ink/10">
              <div className="sticky left-0 z-20 w-48 shrink-0 bg-surface px-4 py-2 text-sm font-medium text-muted">Voiture</div>
              <div className="grid flex-1" style={colonnes}>
                {jours.map((d, i) => {
                  const weekend = [0, 6].includes(d.getUTCDay());
                  const aujourdhui = i + 1 === indexAujourdhui;
                  return (
                    <div key={i} className={`py-1.5 text-center text-xs ${weekend ? "bg-ink/[0.04]" : ""}`}>
                      <span className="block text-muted" aria-hidden="true">{jourCourt.format(d)}</span>
                      <span
                        className={`mx-auto grid size-6 place-items-center rounded-full font-semibold tabular-nums ${aujourdhui ? "bg-accent text-on-accent" : ""}`}
                        aria-current={aujourdhui ? "date" : undefined}
                      >
                        {i + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Une ligne par voiture */}
            <ul>
              {data.cars.map((car) => {
                const lignes = parVoiture(car._id);
                const couloirs = Math.max(1, ...lignes.map((b) => b.couloir + 1));
                return (
                <li key={car._id} className="flex border-b border-ink/5 last:border-0">
                  <div className="sticky left-0 z-20 w-48 shrink-0 border-r border-ink/10 bg-surface px-4 py-2.5">
                    <CarCell car={car} detail={car.statut === "approuvee" ? car.ville : "Hors ligne"} />
                  </div>
                  <div className="relative grid flex-1 auto-rows-[2.25rem] gap-y-1 py-3" style={colonnes}>
                    {/* Fond : week-ends grisés et trait du jour */}
                    {jours.map((d, i) => (
                      <span
                        key={i}
                        aria-hidden="true"
                        style={{ gridColumn: i + 1, gridRow: `1 / span ${couloirs}` }}
                        className={`-my-3 border-l border-ink/5 ${[0, 6].includes(d.getUTCDay()) ? "bg-ink/[0.04]" : ""} ${i + 1 === indexAujourdhui ? "border-l-2 border-l-accent" : ""}`}
                      />
                    ))}
                    {lignes.map((b) => {
                      const statut = b.statut === "confirmee" ? "confirmée" : "en attente";
                      return (
                        <Link
                          key={b._id}
                          to={`/agence/reservations/${b._id}`}
                          style={{ ...position(b), gridRow: b.couloir + 1 }}
                          title={`${b.client?.nom || "Client"}, ${formatPeriode(b.dateDebut, b.dateFin)}, ${statut}`}
                          aria-label={`${b.client?.nom || "Client"}, ${formatPeriode(b.dateDebut, b.dateFin)}, ${statut}`}
                          className={`z-10 mx-0.5 flex h-9 min-w-0 items-center truncate rounded-md px-2 text-xs font-semibold hover:brightness-110 ${STYLE_BARRE[b.statut]}`}
                        >
                          <span className="truncate">{b.client?.nom || "Client"}</span>
                        </Link>
                      );
                    })}
                  </div>
                </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    );

  return (
    <>
      <PageHeader titre="Calendrier" description="Les locations de chaque voiture, jour par jour." />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => allerA(decaler(mois, -1))} aria-label="Mois précédent" className="grid size-10 place-items-center rounded-xl hover:bg-ink/5">
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <h2 className="min-w-44 text-center font-stretch-semi-expanded text-lg font-bold first-letter:uppercase" aria-live="polite">
            {moisLong.format(debutMois)}
          </h2>
          <button type="button" onClick={() => allerA(decaler(mois, 1))} aria-label="Mois suivant" className="grid size-10 place-items-center rounded-xl hover:bg-ink/5">
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
          {mois !== moisCourant() && (
            <Button variant="ghost" size="sm" onClick={() => allerA(moisCourant())}>
              Aujourd'hui
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span className="text-muted">{data ? `${occupation} location${occupation > 1 ? "s" : ""} confirmée${occupation > 1 ? "s" : ""} ce mois-ci` : ""}</span>
          <ul className="flex gap-4" aria-label="Légende">
            <li className="inline-flex items-center gap-2">
              <span aria-hidden="true" className={`h-3.5 w-6 rounded ${STYLE_BARRE.confirmee}`} />
              Confirmée
            </li>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden="true" className={`h-3.5 w-6 rounded ${STYLE_BARRE.en_attente}`} />
              En attente
            </li>
          </ul>
        </div>
      </div>

      {contenu}
    </>
  );
}
