import { useLayoutEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "./Header";
import Footer from "./Footer";
import { gsap, useGSAP } from "../../lib/gsap";

// Gabarit commun : en-tête, page courante (avec fondu de transition), pied de page.
export default function AppLayout() {
  const { pathname, hash } = useLocation();
  const pageRef = useRef(null);

  // Chaque nouvelle page commence en haut, sauf lien vers une ancre (la page y descend).
  useLayoutEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  // Transition de page : fondu court (opacité seulement : pas de mouvement, donc gardé
  // aussi sous "mouvement réduit", et pas de transform qui casserait les fonds fixed).
  // On change de page souvent : 200 ms, pas plus.
  useGSAP(
    () => {
      gsap.fromTo(
        pageRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.2, ease: "power2.out", clearProps: "opacity" }
      );
    },
    { dependencies: [pathname], revertOnUpdate: true }
  );

  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main id="contenu" ref={pageRef} tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
