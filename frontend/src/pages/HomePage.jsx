import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import CarCard from "../components/CarCard";
import Counters from "../components/Counters";
import FilterBar from "../components/FilterBar";
import HowItWorks from "../components/HowItWorks";
import Showroom from "../components/Showroom";
import Button from "../components/ui/Button";
import useFetch from "../hooks/useFetch";
import useAuth from "../hooks/useAuth";
import { apiRequest } from "../lib/api";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK, TABLET_MOTION } from "../lib/gsap";
import { ajouterJours, aujourdhui, formatNombre, formatPeriode, pluriel } from "../lib/format";
import { champ, messageErreur, wrap } from "../styles";
import hero from "../assets/hero-nuit.webp";
import heroSm from "../assets/hero-nuit-sm.webp";
import crossover from "../assets/vitrine/crossover-argent.webp";

// ---------- Filtres (useReducer) ----------
// ville / dates : recherche envoyée à l'API quand on valide le formulaire ("applique").
// carburant / boîte / places / prix / tri : affinage instantané côté client.
const initialFilters = {
  ville: "",
  dateDebut: "",
  dateFin: "",
  carburant: "",
  boite: "",
  places: "",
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
      return { ...state, carburant: "", boite: "", places: "", prixMax: "", tri: "recent" };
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
  // Meilleure note d'abord ; à note égale, la plus commentée.
  note: (a, b) => (b.avis?.moyenne || 0) - (a.avis?.moyenne || 0) || (b.avis?.nombre || 0) - (a.avis?.nombre || 0),
};

function SkeletonGrid() {
  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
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

  // Vitrine et compteurs : tout le catalogue publié, indépendamment de la recherche
  // (une recherche ne doit pas changer la hauteur de la vitrine au-dessus des résultats).
  const vitrineReq = useFetch("/cars");
  const tousLesCars = vitrineReq.data?.cars;
  const vitrine = useMemo(
    () => (tousLesCars ? [...tousLesCars].sort((a, b) => b.prixParJour - a.prixParJour).slice(0, 8) : null),
    [tousLesCars]
  );
  const chiffres = useMemo(() => {
    if (!options?.total || !tousLesCars) return null;
    const agences = new Set(tousLesCars.map((c) => c.owner?._id || c.owner)).size;
    return [
      { valeur: options.total, label: options.total > 1 ? "voitures en ligne" : "voiture en ligne" },
      { valeur: options.villes.length, label: options.villes.length > 1 ? "villes de départ" : "ville de départ" },
      { valeur: agences, label: agences > 1 ? "agences de location" : "agence de location" },
    ];
  }, [options, tousLesCars]);

  // Liste filtrée et triée : recalculée seulement si les données ou l'affinage changent.
  const voitures = useMemo(() => {
    const list = (data?.cars || []).filter(
      (c) =>
        (!filters.carburant || c.carburant === filters.carburant) &&
        (!filters.boite || c.boite === filters.boite) &&
        (!filters.places || c.places >= Number(filters.places)) &&
        (!filters.prixMax || c.prixParJour <= Number(filters.prixMax))
    );
    return [...list].sort(TRIS[filters.tri]);
  }, [data, filters.carburant, filters.boite, filters.places, filters.prixMax, filters.tri]);

  // Favoris (clients connectés) : cœur sur chaque carte. Mise à jour immédiate de
  // l'affichage, puis appel à l'API ; en cas d'erreur, on revient en arrière.
  const { user } = useAuth();
  const estClient = user?.role === "client";
  const favorisReq = useFetch(estClient ? "/favorites/ids" : null);
  const [favorisLocaux, setFavorisLocaux] = useState(null); // null = pas encore modifié
  const favoris = favorisLocaux || new Set(favorisReq.data?.ids || []);

  async function basculerFavori(car) {
    const avant = favoris;
    const retirer = avant.has(car._id);
    const apres = new Set(avant);
    if (retirer) apres.delete(car._id);
    else apres.add(car._id);
    setFavorisLocaux(apres);
    try {
      if (retirer) await apiRequest(`/favorites/${car._id}`, { method: "DELETE" });
      else await apiRequest("/favorites", { method: "POST", body: { car: car._id } });
      toast.success(retirer ? `${car.marque} ${car.modele} retirée des favoris.` : `${car.marque} ${car.modele} ajoutée aux favoris.`);
    } catch (err) {
      setFavorisLocaux(avant);
      toast.error(err.message);
    }
  }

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

  // Hero :
  // - entrée une seule fois au chargement (zoom lent de la photo, titre ligne par ligne),
  //   pas quand on arrive par une ancre (le contenu doit être là tout de suite) ;
  // - au défilement, la photo continue de zoomer doucement (scrub) et le texte s'efface ;
  // - à partir de md, le hero est épinglé sans espace réservé (pinSpacing: false) : la
  //   section suivante glisse par-dessus comme un rideau.
  // Le zoom au défilement agit sur le cadre [data-hero-bg], l'entrée sur l'image : deux
  // éléments différents, donc deux "scale" qui ne se marchent pas dessus.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ motion: MOTION_OK, large: TABLET_MOTION }, (ctx) => {
        const { motion, large } = ctx.conditions;
        if (!motion) return;
        // Un seul déclencheur pour l'épinglage, le zoom et l'effacement : un déclencheur créé
        // après l'épinglage sur le même élément serait décalé de la durée de l'épinglage.
        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: heroRef.current,
              start: "top top",
              end: "bottom top",
              scrub: true,
              pin: large,
              pinSpacing: false,
            },
          })
          .to("[data-hero-bg]", { scale: 1.15, duration: 1 }, 0)
          .to("[data-hero-contenu]", { autoAlpha: 0, y: -40, duration: 0.7 }, 0);
        if (location.hash) return;
        gsap
          .timeline({ defaults: { ease: "power3.out" } })
          // Opacité de départ non nulle : l'image compte tout de suite pour le LCP.
          .from("[data-hero-img]", { scale: 1.14, opacity: 0.35, duration: 2.6, ease: "power2.out" })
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

  // Positions des déclencheurs à recalculer quand la mise en page change : un affinage
  // déplace les cartes, et la vitrine épinglée ajoute sa hauteur de défilement au-dessus
  // des résultats quand ses voitures arrivent. Les déclencheurs sont créés dans le
  // désordre (au gré des réponses de l'API) : sort() les remet dans l'ordre de la page.
  // Ce useEffect du parent passe après les useGSAP des sections (effets des enfants d'abord).
  const ancreTraitee = useRef(false);
  useEffect(() => {
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    // Arrivée par #voitures (retour depuis une fiche) : la vitrine vient de grandir au-dessus,
    // on redescend une fois sur les résultats.
    if (!ancreTraitee.current && location.hash === "#voitures" && (vitrineReq.data || vitrineReq.error)) {
      ancreTraitee.current = true;
      document.getElementById("voitures")?.scrollIntoView({ block: "start" });
    }
  }, [voitures, chiffres, vitrineReq.data, vitrineReq.error, location.hash]);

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
        {/* Fond : photo (zoom lent), voiles, lueurs sodium et mer, grain. */}
        <div data-hero-bg aria-hidden="true" className="absolute inset-0 -z-20">
          <picture>
            <source media="(max-width: 767px)" srcSet={heroSm} />
            <img
              data-hero-img
              src={hero}
              alt=""
              fetchPriority="high"
              className="h-full w-full object-cover object-[70%_50%] md:object-[72%_50%]"
            />
          </picture>
        </div>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-bg via-bg/35 to-bg/5" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-bg/90 via-bg/35 to-transparent" />
        <div aria-hidden="true" className="lueur-sodium absolute right-[4%] bottom-[6%] -z-10 size-[44vmax] opacity-35" />
        <div aria-hidden="true" className="lueur-mer absolute -top-[25%] -left-[15%] -z-10 size-[55vmax] opacity-70" />
        <div aria-hidden="true" className="grain absolute inset-0 -z-10 opacity-[0.07]" />
        {/* Traînée de phare qui traverse l'écran une fois */}
        <div
          aria-hidden="true"
          data-hero-streak
          className="invisible absolute top-[64%] left-0 -z-10 h-px w-2/5 bg-gradient-to-r from-transparent via-accent to-transparent shadow-[0_0_24px_4px_var(--accent)]"
        />

        <div data-hero-contenu className={`${wrap} flex min-h-svh flex-col justify-end pt-28 pb-16 sm:pb-20`}>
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
            className="mt-8 grid grid-cols-1 gap-3 rounded-2xl border border-ink/15 bg-surface/70 p-3 backdrop-blur-xl sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto]"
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

      {/* ---------- Chiffres (glisse par-dessus le hero) ---------- */}
      {chiffres && (
        <div className="-mt-8">
          <Counters chiffres={chiffres} />
        </div>
      )}

      {/* ---------- Vitrine (défilement horizontal épinglé) ---------- */}
      <Showroom
        cars={vitrine}
        loading={vitrineReq.loading}
        error={vitrineReq.error}
        onRetry={vitrineReq.reload}
        total={options?.total}
        villes={options?.villes.length}
      />

      {/* ---------- Comment ça marche ---------- */}
      <HowItWorks />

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
              <img src={crossover} alt="" width="1178" height="604" loading="lazy" className="w-44 opacity-80" />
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
                  <CarCard
                    car={car}
                    search={lienSearch}
                    favori={favoris.has(car._id)}
                    onFavori={estClient ? basculerFavori : undefined}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
