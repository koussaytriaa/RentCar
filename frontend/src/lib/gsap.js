// Enregistre les plugins GSAP une seule fois pour toute l'application.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// La barre d'adresse des téléphones change la hauteur de l'écran pendant le défilement :
// on ne recalcule pas toutes les positions pour si peu (évite les sauts des sections épinglées).
ScrollTrigger.config({ ignoreMobileResize: true });

// Seuls les utilisateurs sans préférence "mouvement réduit" voient les animations.
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

// Défilement horizontal épinglé et rideau du hero : écrans larges seulement. Sur téléphone
// (ou en mouvement réduit) la vitrine reste une rangée qu'on fait glisser au doigt.
export const DESKTOP_MOTION = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
export const TABLET_MOTION = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

export { gsap, ScrollTrigger, useGSAP };
