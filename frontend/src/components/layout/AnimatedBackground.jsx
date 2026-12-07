import { useRef } from "react";
import { gsap, useGSAP, MOTION_OK } from "../../lib/gsap";

// Fond de page fixe (comme au TP), même style nuit partout : ciel dégradé, photo
// optionnelle sous un voile, deux lueurs (sodium et mer), voiture détourée optionnelle
// posée sur un sol lumineux, grain et vignette.
// Performance : les lueurs sont des dégradés radiaux (pas de blur sur 70vmax) et ne
// dérivent qu'à partir de lg : tant qu'elles bougent, chaque carte "verre" (backdrop-blur)
// recalcule son flou à chaque image. Le grain n'utilise pas de mode de fusion.
// Mouvement réduit : les lueurs s'arrêtent (règle globale dans index.css) et la voiture
// est posée directement, sans entrée.
export default function AnimatedBackground({ image, imagePosition = "center", strength = "normal", car }) {
  const carRef = useRef(null);

  // Entrée de la voiture : une fois, au chargement de la page (transform + opacité).
  useGSAP(
    () => {
      if (!car) return undefined;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(carRef.current, { xPercent: 10, autoAlpha: 0, duration: 1.3, ease: "power3.out", delay: 0.15 });
      });
      return () => mm.revert();
    },
    { dependencies: [car] }
  );

  const voile =
    strength === "fort"
      ? "bg-gradient-to-b from-bg/85 via-bg/85 to-bg"
      : "bg-gradient-to-b from-bg/40 via-bg/65 to-bg";

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg">
      {/* Ciel : un peu plus clair en haut à droite, comme une ville au loin. */}
      <div className="absolute inset-0 bg-[radial-gradient(110%_70%_at_75%_0%,color-mix(in_oklab,var(--surface)_95%,transparent),transparent_65%)]" />
      {image && (
        <img
          src={image}
          alt=""
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover opacity-35 dark:opacity-100"
          style={{ objectPosition: imagePosition }}
        />
      )}
      <div className={`absolute inset-0 ${voile}`} />
      <div className="lueur-sodium absolute -top-1/4 -left-1/4 size-[70vmax] rounded-full opacity-50 lg:animate-lueur" />
      <div className="lueur-mer absolute -right-1/4 -bottom-1/3 size-[60vmax] rounded-full lg:animate-lueur-inverse" />

      {car && (
        <div ref={carRef} className="absolute right-[-7vw] bottom-[7vh] hidden w-[min(56vw,60rem)] lg:block">
          <div className="sol-voiture absolute inset-x-[2%] -bottom-[9%] h-[26%]" />
          <img src={car} alt="" decoding="async" className="relative w-full" />
        </div>
      )}

      <div className="grain absolute inset-0 opacity-[0.05]" />
      <div className="absolute inset-0 dark:bg-[radial-gradient(120%_90%_at_50%_35%,transparent_55%,rgb(2_6_23/0.75))]" />
    </div>
  );
}
