import { CarFront } from "lucide-react";
import { firstCarImage } from "../lib/images";

// Vignette + nom d'une voiture dans une cellule de tableau ou une liste.
// Une voiture supprimée depuis s'affiche « Voiture supprimée » (l'historique reste lisible).
export default function CarCell({ car, detail, taille = "md" }) {
  const image = car && firstCarImage(car);
  const dim = taille === "lg" ? "h-14 w-20" : "h-10 w-14";
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className={`${dim} shrink-0 overflow-hidden rounded-lg bg-ink/5`}>
        {image ? (
          <img src={image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-muted">
            <CarFront className="size-5" aria-hidden="true" />
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold">{car ? `${car.marque} ${car.modele}` : "Voiture supprimée"}</span>
        {detail && <span className="block truncate text-sm text-muted">{detail}</span>}
      </span>
    </div>
  );
}
