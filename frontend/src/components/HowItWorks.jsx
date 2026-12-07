import { useRef, useState } from "react";
import Badge from "./ui/Badge";
import { gsap, ScrollTrigger, useGSAP, MOTION_OK } from "../lib/gsap";
import { wrap } from "../styles";
import berline from "../assets/vitrine/berline-graphite.webp";

// Le parcours réel d'une location dans RentCar (une vraie suite d'étapes : d'où la numérotation).
const ETAPES = [
  {
    titre: "Choisissez la ville et les dates",
    texte: "Le catalogue n'affiche alors que les voitures encore libres sur votre période.",
  },
  {
    titre: "Envoyez votre demande",
    texte: "Le prix total est calculé d'avance : nombre de jours × prix par jour. Aucun paiement en ligne.",
  },
  {
    titre: "L'agence confirme",
    texte: "Vous suivez le statut dans « Mes réservations » : en attente, puis confirmée.",
  },
  {
    titre: "Prenez le volant",
    texte: "Récupérez la voiture auprès de l'agence le jour du départ. Un imprévu ? Annulez avant le départ.",
  },
];

// Frise « Comment ça marche » : une ligne se dessine au défilement (scaleY, scrub) et
// chaque étape s'allume quand la ligne l'atteint. Sans animation (mouvement réduit),
// la ligne est pleine et toutes les étapes sont allumées.
export default function HowItWorks() {
  const ref = useRef(null);
  const [actives, setActives] = useState(ETAPES.length);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        setActives(0);
        gsap.fromTo(
          "[data-frise-ligne]",
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: { trigger: "[data-frise]", start: "top 65%", end: "bottom 65%", scrub: 0.4 },
          }
        );
        gsap.utils.toArray("[data-etape]").forEach((li, i) => {
          ScrollTrigger.create({
            trigger: li,
            start: "top+=20 65%",
            onEnter: () => setActives(i + 1),
            onLeaveBack: () => setActives(i),
          });
        });
        return () => setActives(ETAPES.length);
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  const confirmee = actives >= 3;

  return (
    <section ref={ref} aria-labelledby="titre-etapes" className="relative overflow-hidden py-24 sm:py-32">
      <div aria-hidden="true" className="lueur-sodium absolute right-[-20%] bottom-[-30%] size-[50rem] opacity-50" />

      <div className={`${wrap} relative grid gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20`}>
        <div>
          <h2 id="titre-etapes" className="font-stretch-expanded text-3xl font-extrabold tracking-tight sm:text-5xl">
            Comment ça marche
          </h2>
          <p className="mt-4 max-w-md text-lg text-muted">De la recherche aux clés, en quatre étapes.</p>

          <div data-frise className="relative mt-14">
            <div aria-hidden="true" className="absolute top-5 bottom-5 left-5 w-px -translate-x-1/2 bg-ink/12">
              <div
                data-frise-ligne
                className="h-full w-full origin-top bg-gradient-to-b from-accent via-accent to-accent/50 shadow-[0_0_12px_var(--accent)]"
              />
            </div>
            <ol>
            {ETAPES.map((etape, i) => {
              const active = i < actives;
              return (
                <li key={etape.titre} data-etape className="relative grid grid-cols-[2.5rem_1fr] gap-5 pb-12 last:pb-0">
                  <span
                    aria-hidden="true"
                    className={`relative grid size-10 place-items-center rounded-full border text-sm font-bold tabular-nums transition-[background-color,border-color,color,box-shadow] duration-300 ${
                      active
                        ? "border-accent bg-accent text-on-accent shadow-[0_0_24px_-4px_var(--accent)]"
                        : "border-ink/20 bg-bg text-muted"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="pt-1.5">
                    <h3 className="font-stretch-semi-expanded text-xl font-bold tracking-tight">
                      <span className="sr-only">Étape {i + 1} : </span>
                      {etape.titre}
                    </h3>
                    <p className={`mt-2 max-w-md transition-colors duration-300 ${active ? "text-ink/80" : "text-muted"}`}>
                      {etape.texte}
                    </p>
                  </div>
                </li>
              );
            })}
            </ol>
          </div>
        </div>

        {/* Visuel collant : la demande passe de « En attente » à « Confirmée » quand la
            frise atteint l'étape 3 (mêmes statuts que dans l'application). */}
        <div aria-hidden="true" className="relative hidden lg:block">
          <div className="sticky top-1/2 -translate-y-1/2">
            <div className="relative">
              <div className="lueur-mer absolute top-1/2 left-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2" />
              <div className="sol-voiture absolute inset-x-[6%] -bottom-[7%] h-[30%]" />
              <img src={berline} alt="" width="1270" height="535" loading="lazy" decoding="async" className="relative w-full" />
              <div className="absolute -top-6 left-[6%] flex items-center gap-3 rounded-2xl border border-ink/10 bg-surface/90 px-4 py-3 shadow-[0_20px_40px_-24px_rgb(0_0_0/0.8)]">
                <span className="text-sm font-medium text-ink/80">Votre demande</span>
                <Badge statut={confirmee ? "confirmee" : "en_attente"} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
