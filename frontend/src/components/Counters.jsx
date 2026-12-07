import { useRef } from "react";
import { gsap, useGSAP, MOTION_OK } from "../lib/gsap";
import { wrap } from "../styles";
import coupe from "../assets/vitrine/coupe-ambre.webp";

// Chiffres du catalogue (venus de l'API, passés par la page) : ils comptent depuis 0
// quand ils entrent dans l'écran. Le nombre animé est masqué aux lecteurs d'écran, qui
// lisent la valeur finale (sr-only) au lieu d'une suite de chiffres.
// Cette section glisse par-dessus le hero épinglé (z-10, fond opaque, coins arrondis).
export default function Counters({ chiffres }) {
  const ref = useRef(null);
  const cle = chiffres.map((c) => c.valeur).join("-");

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const nombres = gsap.utils.toArray("[data-compteur]");
        nombres.forEach((el, i) => {
          const fin = Number(el.dataset.compteur);
          const proxy = { v: 0 };
          el.textContent = "0";
          gsap.to(proxy, {
            v: fin,
            duration: 1.6,
            delay: i * 0.12,
            ease: "power3.out",
            onUpdate: () => {
              el.textContent = String(Math.round(proxy.v));
            },
            scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none none" },
          });
        });
        // La voiture avance un peu pendant que la section traverse l'écran (scrub).
        gsap.fromTo(
          "[data-compteurs-voiture]",
          { xPercent: -10 },
          {
            xPercent: 4,
            ease: "none",
            scrollTrigger: { trigger: ref.current, start: "top bottom", end: "bottom top", scrub: true },
          }
        );
        // Retour à la valeur finale si l'animation est interrompue (démontage, resize).
        return () => nombres.forEach((el) => (el.textContent = el.dataset.compteur));
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [cle], revertOnUpdate: true }
  );

  return (
    <section
      ref={ref}
      aria-labelledby="titre-chiffres"
      className="relative z-10 overflow-hidden rounded-t-[2rem] border-t border-ink/10 bg-bg"
    >
      <div aria-hidden="true" className="lueur-sodium absolute top-1/2 right-[-15%] size-[55rem] -translate-y-1/2 opacity-60" />
      <div aria-hidden="true" className="grain absolute inset-0 opacity-[0.04]" />

      <div className={`${wrap} relative grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]`}>
        <div>
          <h2 id="titre-chiffres" className="font-stretch-expanded text-3xl font-extrabold tracking-tight sm:text-5xl">
            Le catalogue en chiffres
          </h2>
          <p className="mt-4 max-w-md text-lg text-muted">
            Chaque annonce est relue par l'équipe RentCar avant d'apparaître ici.
          </p>
          <dl className="mt-12 grid grid-cols-3 gap-4 border-t border-ink/10 pt-8 sm:gap-8">
            {chiffres.map(({ valeur, label }) => (
              <div key={label} className="flex flex-col gap-2">
                <dt className="text-sm text-muted sm:text-base">{label}</dt>
                <dd className="order-first font-stretch-expanded text-[clamp(2.75rem,7vw,5.5rem)] leading-none font-extrabold tracking-tight tabular-nums">
                  <span aria-hidden="true" data-compteur={valeur}>
                    {valeur}
                  </span>
                  <span className="sr-only">{valeur}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div aria-hidden="true" className="relative">
          <div className="sol-voiture absolute inset-x-[4%] -bottom-[8%] h-[34%]" />
          <img
            data-compteurs-voiture
            src={coupe}
            alt=""
            width="1367"
            height="426"
            loading="lazy"
            decoding="async"
            className="relative w-full"
          />
        </div>
      </div>
    </section>
  );
}
