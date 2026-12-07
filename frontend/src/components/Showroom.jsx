import { useEffect, useRef } from "react";
import { CarFront } from "lucide-react";
import Button from "./ui/Button";
import { firstCarImage } from "../lib/images";
import { formatNombre, pluriel } from "../lib/format";
import { gsap, useGSAP, DESKTOP_MOTION } from "../lib/gsap";
import { messageErreur, wrap } from "../styles";
import toutTerrain from "../assets/vitrine/tout-terrain-noir.webp";

// Largeur des cartes, et marge gauche/droite de la rangée alignée sur les bords du
// contenu (.wrap : max-w-7xl + px-8). Le % d'un padding se rapporte à la largeur de
// la zone de défilement, sans la barre de défilement (contrairement à 100vw).
const LARGEUR = "w-[80vw] max-w-[22rem] shrink-0 snap-start sm:w-[22rem] lg:w-[25rem] lg:max-w-none";
const MARGES = "px-5 sm:px-[max(2rem,calc((100%-80rem)/2+2rem))]";
const MARGES_SNAP = "scroll-px-5 sm:scroll-px-[max(2rem,calc((100%-80rem)/2+2rem))]";

function ShowroomCard({ car }) {
  const image = firstCarImage(car);
  const nom = `${car.marque} ${car.modele}`;
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-ink/10 bg-surface/85 transition-[translate,border-color,box-shadow] duration-200 ease-out-strong hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-[0_30px_60px_-34px_rgb(0_0_0/0.8)] has-focus-visible:border-accent">
      <div className="relative aspect-[4/3] overflow-hidden bg-ink/5">
        {image ? (
          // Cadre plus large que la carte : la photo glisse dedans (parallaxe) sans laisser de vide.
          <div data-parallaxe className="absolute inset-y-0 -left-[8%] w-[116%]">
            <img
              src={image}
              alt={nom}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-out-strong group-hover:scale-[1.03]"
            />
          </div>
        ) : (
          <div className="grid h-full place-items-center text-muted">
            <CarFront className="size-12" aria-hidden="true" />
          </div>
        )}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-surface/85 to-transparent" />
        <p className="absolute top-4 left-4 rounded-full border border-white/15 bg-black/55 px-3 py-1 text-xs font-medium text-white">
          {car.ville}
        </p>
      </div>

      <div className="flex flex-1 flex-col gap-6 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-muted">{car.marque}</p>
            <h3 className="truncate font-stretch-semi-expanded text-2xl font-bold tracking-tight">{car.modele}</h3>
          </div>
          <p className="shrink-0 text-right leading-tight">
            <span className="font-stretch-semi-expanded text-2xl font-extrabold tabular-nums">
              {formatNombre(car.prixParJour)} DT
            </span>
            <span className="block text-xs text-muted">par jour</span>
          </p>
        </div>
        <Button to={`/voitures/${car._id}`} variant="secondary" className="mt-auto w-full" aria-label={`Réserver ${nom}`}>
          Réserver
        </Button>
      </div>
    </article>
  );
}

function SkeletonRow() {
  return (
    <ul className={`flex gap-5 overflow-hidden ${MARGES}`} aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className={`${LARGEUR} overflow-hidden rounded-[1.75rem] border border-ink/10 bg-surface/50`}>
          <div className="aspect-[4/3] animate-pulse bg-ink/8" />
          <div className="space-y-3 p-6">
            <div className="h-3 w-1/3 animate-pulse rounded bg-ink/10" />
            <div className="h-6 w-2/3 animate-pulse rounded bg-ink/10" />
            <div className="mt-6 h-11 animate-pulse rounded-xl bg-ink/8" />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Vitrine : sur ordinateur, la section est épinglée et le défilement vertical fait
// glisser la rangée de voitures vers la gauche (ScrollTrigger pin + scrub, translateX
// de la rangée), avec une barre de progression et une légère parallaxe des photos.
// Sur téléphone ou en mouvement réduit : rangée native qu'on fait glisser (scroll-snap),
// la même barre suit alors le défilement horizontal.
export default function Showroom({ cars, loading, error, onRetry, total, villes }) {
  const sectionRef = useRef(null);
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const barRef = useRef(null);
  const liste = cars || [];

  // Mode natif : la barre suit le défilement horizontal (écriture directe du style,
  // pas d'état React à chaque événement).
  useEffect(() => {
    const vp = viewportRef.current;
    const bar = barRef.current;
    if (!vp || !bar) return undefined;
    const onScroll = () => {
      const max = vp.scrollWidth - vp.clientWidth;
      bar.style.transform = `scaleX(${max > 0 ? vp.scrollLeft / max : 0})`;
    };
    onScroll();
    vp.addEventListener("scroll", onScroll, { passive: true });
    return () => vp.removeEventListener("scroll", onScroll);
  }, [cars]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(DESKTOP_MOTION, () => {
        const vp = viewportRef.current;
        const track = trackRef.current;
        if (!vp || !track) return undefined;
        const distance = () => Math.max(0, track.scrollWidth - vp.clientWidth);
        if (distance() < 40) return undefined; // tout tient à l'écran : rien à faire défiler

        // La rangée est déplacée par le défilement vertical : plus de défilement natif.
        gsap.set(vp, { overflowX: "hidden" });

        // ease "none" obligatoire : position horizontale proportionnelle au défilement.
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });
        tl.to(track, { x: () => -distance() }, 0).fromTo(barRef.current, { scaleX: 0 }, { scaleX: 1 }, 0);

        // Parallaxe : chaque photo glisse dans son cadre pendant que sa carte traverse l'écran.
        gsap.utils.toArray("[data-parallaxe]", track).forEach((el) => {
          gsap.fromTo(
            el,
            { xPercent: -5 },
            {
              xPercent: 5,
              ease: "none",
              scrollTrigger: {
                trigger: el.closest("li"),
                containerAnimation: tl,
                start: "left right",
                end: "right left",
                scrub: true,
              },
            }
          );
        });

        // Clavier : Tab sur une carte encore hors de l'écran. Le navigateur fait défiler la
        // zone (overflow hidden) et la page pour montrer l'élément : on annule le premier,
        // puis, à l'image suivante (après son défilement à lui), on fait défiler la page
        // jusqu'à la position qui amène cette carte au centre.
        const onFocus = (e) => {
          const item = e.target.closest("li");
          vp.scrollLeft = 0;
          requestAnimationFrame(() => {
            vp.scrollLeft = 0;
            const st = tl.scrollTrigger;
            if (!st || !item) return;
            const d = distance();
            const gauche = item.offsetLeft - st.progress * d; // position visée de la carte dans la zone
            if (gauche >= 0 && gauche + item.offsetWidth <= vp.clientWidth) return;
            const cible = gsap.utils.clamp(0, d, item.offsetLeft - (vp.clientWidth - item.offsetWidth) / 2);
            window.scrollTo(0, st.start + (cible / d) * (st.end - st.start));
          });
        };
        track.addEventListener("focusin", onFocus);
        return () => track.removeEventListener("focusin", onFocus);
      });
      return () => mm.revert();
    },
    { scope: sectionRef, dependencies: [cars], revertOnUpdate: true }
  );

  if (!loading && !error && liste.length === 0) return null;

  const prix = liste.map((c) => c.prixParJour);
  const intro = liste.length
    ? `Le haut de gamme du catalogue : ${pluriel(liste.length, "voiture")}, de ${formatNombre(Math.min(...prix))} à ${formatNombre(Math.max(...prix))} DT par jour.`
    : "Le haut de gamme du catalogue.";

  return (
    <section
      ref={sectionRef}
      id="vitrine"
      aria-labelledby="titre-vitrine"
      className="relative overflow-hidden bg-bg py-20 sm:py-24 lg:flex lg:h-svh lg:flex-col lg:justify-center lg:py-0 lg:pt-16"
    >
      <div aria-hidden="true" className="lueur-mer absolute -top-1/3 -left-1/4 size-[60rem] opacity-80" />
      <div aria-hidden="true" className="grain absolute inset-0 opacity-[0.04]" />

      <div className={`${wrap} relative flex flex-wrap items-end justify-between gap-6`}>
        <div className="max-w-xl">
          <h2 id="titre-vitrine" className="font-stretch-expanded text-3xl font-extrabold tracking-tight sm:text-5xl">
            En vitrine
          </h2>
          <p className="mt-3 text-lg text-muted">{intro}</p>
        </div>
        {/* Progression dans la vitrine (décorative : la position se voit aux cartes). */}
        <div aria-hidden="true" className="h-0.5 w-full overflow-hidden rounded-full bg-ink/10 sm:w-56">
          <div ref={barRef} className="h-full w-full origin-left scale-x-0 rounded-full bg-accent" />
        </div>
      </div>

      <div className="relative mt-10">
        {loading && !cars ? (
          <SkeletonRow />
        ) : error && !cars ? (
          <div className={`${wrap} space-y-4`}>
            <p role="alert" className={messageErreur}>
              {error}
            </p>
            <Button variant="secondary" onClick={onRetry}>
              Réessayer
            </Button>
          </div>
        ) : (
          <div ref={viewportRef} className={`rangee-defilante snap-x snap-mandatory overflow-x-auto ${MARGES_SNAP}`}>
            <ul ref={trackRef} className={`relative flex w-max gap-5 pt-1 pb-5 ${MARGES}`}>
              {liste.map((car) => (
                <li key={car._id} className={LARGEUR}>
                  <ShowroomCard car={car} />
                </li>
              ))}
              <li className={`${LARGEUR} lg:w-[30rem]`}>
                <div className="relative flex h-full flex-col justify-end overflow-hidden rounded-[1.75rem] border border-ink/10 bg-gradient-to-b from-surface/40 to-surface/90 p-6 sm:p-8">
                  <div aria-hidden="true" className="lueur-sodium absolute -top-1/4 left-1/2 size-[30rem] -translate-x-1/2 opacity-70" />
                  <img
                    src={toutTerrain}
                    alt=""
                    width="1196"
                    height="719"
                    loading="lazy"
                    decoding="async"
                    className="relative mx-auto mb-6 w-[92%]"
                  />
                  <p className="relative font-stretch-expanded text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {total ? `${pluriel(total, "voiture")} dans ${pluriel(villes, "ville")}` : "Tout le catalogue"}
                  </p>
                  <p className="relative mt-2 text-muted">Filtrez par ville, dates, carburant, boîte et prix.</p>
                  <Button href="#voitures" className="relative mt-6 w-full">
                    Voir tout le catalogue
                  </Button>
                </div>
              </li>
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
