import { useCallback, useEffect, useRef, useState } from "react";

// Menu déroulant : se ferme au clic à l'extérieur et avec Échap (le focus revient au bouton).
export default function usePopover() {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef(null);
  const boutonRef = useRef(null);

  const fermer = useCallback(() => setOuvert(false), []);

  useEffect(() => {
    if (!ouvert) return undefined;
    const clic = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOuvert(false);
    };
    const touche = (e) => {
      if (e.key === "Escape") {
        setOuvert(false);
        boutonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", clic);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]);

  return { ouvert, setOuvert, fermer, ref, boutonRef };
}
