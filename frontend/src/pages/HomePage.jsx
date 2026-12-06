import { useEffect, useMemo, useReducer, useRef } from "react";
import { useLocation } from "react-router-dom";
import { CalendarDays, MapPin, SearchX } from "lucide-react";
import CarCard from "../components/CarCard";
import FilterBar from "../components/FilterBar";
import Button from "../components/ui/Button";
import useFetch from "../hooks/useFetch";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "../lib/gsap";
import { ajouterJours, aujourdhui, formatNombre, formatPeriode, pluriel } from "../lib/format";
import { champ, messageErreur, wrap } from "../styles";
import hero from "../assets/hero.webp";
import heroSm from "../assets/hero-sm.webp";

// ---------- Filtres (useReducer) ----------
// ville / dates : recherche envoyée à l'API quand on valide le formulaire ("applique").
// carburant / boîte / prix / tri : affinage instantané côté client.
const initialFilters = {
  ville: "",
  dateDebut: "",
  dateFin: "",
  carburant: "",
  boite: "",
  prixMax: "",
  tri: "recent",
  applique: { ville: "", dateDebut: "", dateFin: "" },
};

function filtersReducer(state, action) {
  switch (action.type) {
    case "set": {
      const next = { ...state, [action.field]: action.value };
      if (action.field === "dateDebut" && action.value && next.dateFin && next.dateFin <= action.value)
        next.dateFin = ajouterJours(action.value, 1);
      return next;
    }
    case "appliquer": {
      // Les dates ne partent vers l'API que par paire (départ ET retour).
      const paire = Boolean(state.dateDebut && state.dateFin);
      return {
        ...state,
        applique: {
          ville: state.ville.trim(),
          dateDebut: paire ? state.dateDebut : "",
          dateFin: paire ? state.dateFin : "",
        },
      };
    }
    case "reset_affinage":
      return { ...state, carburant: "", boite: "", prixMax: "", tri: "recent" };
    case "reset":
      return initialFilters;
    default:
      return state;
  }
}

const TRIS = {
  recent: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  prix_asc: (a, b) => a.prixParJour - b.prixParJour,
  prix_desc: (a, b) => b.prixParJour - a.prixParJour,
  annee: (a, b) => b.annee - a.annee,
};

function SkeletonGrid() {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="overflow-hidden rounded-2xl border border-ink/10 bg-surface/50">
          <div className="aspect-[3/2] animate-pulse bg-ink/8" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-ink/10" />
            <div className="h-5 w-2/3 animate-pulse rounded bg-ink/10" />
            <div className="h-3 w-full animate-pulse rounded bg-ink/8" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function HomePage() {
  const [filters, dispatch] = useReducer(filtersReducer, initialFilters);
  const heroRef = useRef(null);
  const gridRef = useRef(null);
  const villeRef = useRef(null);
  const location = useLocation();
  const today = aujourdhui();

  const { applique } = filters;
  const query = new URLSearchParams(Object.entries(applique).filter(([, v]) => v)).toString();
  const { data, loading, error, reload } = useFetch(`/cars${query ? `?${query}` : ""}`);
  const { data: optionsData } = useFetch("/cars/options");
  const options = optionsData?.options;

  // Chiffres du hero et borne du curseur de prix : catalogue publié complet (API /cars/options).
  const fait =
    options?.total > 0
      ? `${pluriel(options.total, "voiture")} vérifiée${options.total > 1 ? "s" : ""} dans ${pluriel(options.villes.length, "ville")}, dès ${formatNombre(options.prixMin)} DT par jour.`
      : null;
  const prixPlafond = Math.max(100, Math.ceil((options?.prixMax || 0) / 50) * 50);

  // Liste filtrée et triée : recalculée seulement si les données ou l'affinage changent.
  const voitures = useMemo(() => {
    const list = (data?.cars || []).filter(
      (c) =>
        (!filters.carburant || c.carburant === filters.carburant) &&
        (!filters.boite || c.boite === filters.boite) &&
        (!filters.prixMax || c.prixParJour <= Number(filters.prixMax))
    );
    return [...list].sort(TRIS[filters.tri]);
  }, [data, filters.carburant, filters.boite, filters.prixMax, filters.tri]);

  // Liens vers une section de l'accueil (#voitures, #recherche) : on y descend, et
  // #recherche place en plus le curseur dans la ville (useRef).
  useEffect(() => {
    const cible = location.hash.slice(1);
    if (!cible) return;
    document.getElementById(cible)?.scrollIntoView({ block: cible === "recherche" ? "center" : "start" });
    if (cible === "recherche") villeRef.current?.focus({ preventScroll: true });
  }, [location.hash]);

  // useRef : la touche "/" place le curseur dans la ville.
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
        e.preventDefault();
        villeRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Entrée du hero : une seule fois au chargement, et pas quand on arrive par une ancre
  // (retour vers la recherche ou les résultats : le contenu doit être là tout de suite).
  useGSAP(
    () => {
      if (location.hash) return undefined;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap
          .timeline({ defaults: { ease: "power3.out" } })
          .from("[data-hero-img]", { scale: 1.08, autoAlpha: 0, duration: 1.8, ease: "power2.out" })
          .from("[data-hero-line] > span", { yPercent: 105, duration: 1, stagger: 0.09 }, 0.25)
          .fromTo(
            "[data-hero-streak]",
            { xPercent: -120, autoAlpha: 0 },
            { xPercent: 260, keyframes: { autoAlpha: [0, 1, 1, 0] }, duration: 1.4, ease: "power2.inOut" },
            0.45
          )
          .from("[data-hero-sub]", { autoAlpha: 0, y: 14, duration: 0.7 }, 0.75)
          .from("[data-hero-search]", { autoAlpha: 0, y: 24, duration: 0.8 }, 0.85);
      });
      return () => mm.revert();
    },
    { scope: heroRef }
  );

  // Cartes : apparition au défilement, par lots (ScrollTrigger.batch), une seule fois
  // par résultat de recherche (dépendance `data`). Les affinages (pastilles, prix, tri)
  // sont fréquents : ils ne rejouent pas l'animation.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const cards = gsap.utils.toArray("[data-car-card]", gridRef.current);
        if (!cards.length) return;
        gsap.set(cards, { autoAlpha: 0, y: 28 });
        ScrollTrigger.batch(cards, {
          start: "top 92%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: 0.7,
              ease: "power3.out",
              stagger: 0.07,
              overwrite: true,
              clearProps: "transform",
            }),
        });
      });
      return () => mm.revert();
    },
    { scope: gridRef, dependencies: [data], revertOnUpdate: true }
  );

  // Un affinage déplace les cartes : on recalcule les positions des déclencheurs pour
  // qu'une carte encore masquée qui remonte dans l'écran apparaisse aussitôt.
  useEffect(() => {
    ScrollTrigger.refresh();
  }, [voitures]);

  const set = (field) => (e) => dispatch({ type: "set", field, value: e.target.value });

  function handleSearch(e) {
    e.preventDefault();
    dispatch({ type: "appliquer" });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("voitures")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }

  const datesActives = applique.dateDebut && applique.dateFin;
  const lienSearch = datesActives ? `?dateDebut=${applique.dateDebut}&dateFin=${applique.dateFin}` : "";

  return (
    <>
      {/* ---------- Hero (toujours en thème nuit) ---------- */}
      <section ref={heroRef} className="dark relative isolate overflow-hidden bg-bg text-ink">
        <picture>
          <source media="(max-width: 767px)" srcSet={heroSm} />
          <img
            data-hero-img
            src={hero}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_50%] md:object-[67%_50%]"
          />
        </picture>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-bg via-bg/30 to-bg/10" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-bg/85 via-bg/30 to-transparent" />
        <div aria-hidden="true" className="grain absolute inset-0 -z-10 opacity-[0.07] mix-blend-overlay" />
        {/* Traînée de phare qui traverse l'écran une fois */}
        <div
          aria-hidden="true"
          data-hero-streak
          className="invisible absolute top-[64%] left-0 -z-10 h-px w-2/5 bg-gradient-to-r from-transparent via-accent to-transparent shadow-[0_0_24px_4px_var(--accent)]"
        />

        <div className={`${wrap} flex min-h-svh flex-col justify-end pt-28 pb-10 sm:pb-14`}>
          {/* Une ligne visuelle par masque : chaque ligne monte seule, à toutes les largeurs. */}
          <h1 className="font-stretch-expanded text-[clamp(2.5rem,7vw,5.75rem)] leading-[0.95] font-extrabold tracking-[-0.035em]">
            {["Louez une", "voiture", "partout en", "Tunisie."].map((ligne) => (
              <span key={ligne} data-hero-line className="-mb-[0.12em] block overflow-hidden pb-[0.12em]">
                <span className="block">{ligne}</span>
              </span>
            ))}
          </h1>
          <p data-hero-sub className="mt-5 max-w-xl text-lg text-ink/80 sm:text-xl">
            {fait || "Des agences locales vérifiées, de Tunis à Djerba."}
          </p>

          <form
            id="recherche"
            data-hero-search
            onSubmit={handleSearch}
            role="search"
            aria-label="Rechercher une voiture"
            className="mt-8 grid gap-3 rounded-2xl border border-ink/15 bg-surface/70 p-3 backdrop-blur-xl sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto]"
          >
            <div className="relative sm:col-span-2 lg:col-span-1">
              <label htmlFor="recherche-ville" className="sr-only">
                Ville
              </label>
              <MapPin aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
              <input
                ref={villeRef}
                id="recherche-ville"
                list="villes"
                value={filters.ville}
                onChange={set("ville")}
                placeholder="Ville de départ (toutes)"
                autoComplete="off"
                className={`${champ} h-13 pl-12`}
              />
              <datalist id="villes">
                {(options?.villes || []).map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
            </div>
            <div className="relative">
              <label htmlFor="recherche-debut" className="pointer-events-none absolute top-2 left-4 text-[11px] font-medium text-muted">
                Départ
              </label>
              <input
                id="recherche-debut"
                type="date"
                min={today}
                max="9999-12-31"
                value={filters.dateDebut}
                onChange={set("dateDebut")}
                required={Boolean(filters.dateFin)}
                className={`${champ} h-13 pt-4`}
              />
            </div>
            <div className="relative">
              <label htmlFor="recherche-fin" className="pointer-events-none absolute top-2 left-4 text-[11px] font-medium text-muted">
                Retour
              </label>
              <input
                id="recherche-fin"
                type="date"
                min={filters.dateDebut ? ajouterJours(filters.dateDebut, 1) : ajouterJours(today, 1)}
                max="9999-12-31"
                value={filters.dateFin}
                onChange={set("dateFin")}
                required={Boolean(filters.dateDebut)}
                className={`${champ} h-13 pt-4`}
              />
            </div>
            <Button type="submit" size="lg" className="sm:col-span-2 lg:col-span-1">
              Voir les voitures
            </Button>
          </form>
        </div>
      </section>

      {/* ---------- Résultats ---------- */}
      <section id="voitures" aria-labelledby="titre-voitures" className={`${wrap} scroll-mt-20 py-16 sm:py-20`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="titre-voitures" className="font-stretch-expanded text-3xl font-extrabold tracking-tight sm:text-4xl">
              {datesActives ? "Voitures libres sur vos dates" : "Voitures disponibles"}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted" aria-live="polite">
              {!loading && !error && <span>{pluriel(voitures.length, "résultat")}</span>}
              {applique.ville && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden="true" />
                  {applique.ville}
                </span>
              )}
              {datesActives && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {formatPeriode(applique.dateDebut, applique.dateFin)}
                </span>
              )}
            </p>
          </div>
          {query && (
            <Button variant="secondary" onClick={() => dispatch({ type: "reset" })}>
              Effacer la recherche
            </Button>
          )}
        </div>

        <div className="mt-8">
          <FilterBar filters={filters} dispatch={dispatch} options={options} prixPlafond={prixPlafond} />
        </div>

        <div ref={gridRef} className="mt-10">
          {loading && !data ? (
            <SkeletonGrid />
          ) : error ? (
            <div className="space-y-4">
              <p role="alert" className={messageErreur}>
                {error}
              </p>
              <Button variant="secondary" onClick={reload}>
                Réessayer
              </Button>
            </div>
          ) : voitures.length === 0 ? (
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-ink/15 p-8 sm:p-10">
              <SearchX className="size-8 text-muted" aria-hidden="true" />
              <div>
                <p className="font-stretch-semi-expanded text-xl font-bold">Aucune voiture ne correspond.</p>
                <p className="mt-1 text-muted">Changez de ville ou de dates, ou relâchez un filtre.</p>
              </div>
              <Button variant="secondary" onClick={() => dispatch({ type: "reset" })}>
                Voir toutes les voitures
              </Button>
            </div>
          ) : (
            <ul className={`grid gap-6 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60 transition-opacity" : ""}`}>
              {voitures.map((car) => (
                <li key={car._id} className="flex">
                  <CarCard car={car} search={lienSearch} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
