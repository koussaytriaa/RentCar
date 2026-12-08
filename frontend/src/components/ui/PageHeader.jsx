import { useEffect } from "react";
import { titreEspace } from "../../styles";

// En-tête d'une page d'espace connecté : titre, phrase d'explication, actions à droite.
export default function PageHeader({ titre, description, actions, children }) {
  // Titre de l'onglet du navigateur (et de l'historique).
  useEffect(() => {
    if (typeof titre === "string") document.title = `${titre} – RentCar`;
  }, [titre]);

  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className={titreEspace}>{titre}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-muted">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
