import { Link } from "react-router-dom";
import { CarFront, Cog, Fuel, MapPin, Users } from "lucide-react";
import { NoteMoyenne } from "./ui/Stars";
import { firstCarImage } from "../lib/images";
import { formatNombre } from "../lib/format";

// Toute la carte est cliquable via le lien du titre (pseudo-élément ::after),
// ce qui garde un seul lien par carte pour les lecteurs d'écran.
export default function CarCard({ car, search = "" }) {
  const image = firstCarImage(car);

  return (
    <article
      data-car-card
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-surface/70 backdrop-blur-xl transition-[translate,border-color] duration-200 ease-out-strong hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-[0_24px_60px_-30px_rgb(0_0_0/0.6)] has-focus-visible:border-accent"
    >
      <div className="relative aspect-[3/2] overflow-hidden bg-ink/5">
        {image ? (
          <img
            src={image}
            alt={`${car.marque} ${car.modele}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 ease-out-strong group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full place-items-center text-muted">
            <CarFront className="size-12" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-muted">{car.marque}</p>
            <h3 className="truncate font-stretch-semi-expanded text-xl font-bold tracking-tight">
              <Link
                to={`/voitures/${car._id}${search}`}
                className="outline-none after:absolute after:inset-0 after:content-['']"
              >
                {car.modele}
              </Link>
            </h3>
          </div>
          <p className="shrink-0 text-right leading-tight">
            <span className="font-stretch-semi-expanded text-xl font-extrabold tabular-nums">
              {formatNombre(car.prixParJour)} DT
            </span>
            <span className="block text-xs text-muted">par jour</span>
          </p>
        </div>

        <NoteMoyenne avis={car.avis} className="mt-2" />

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink/75">
          <li className="inline-flex items-center gap-1.5">
            <MapPin className="size-4 text-muted" aria-hidden="true" />
            {car.ville}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Cog className="size-4 text-muted" aria-hidden="true" />
            {car.boite}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Fuel className="size-4 text-muted" aria-hidden="true" />
            {car.carburant}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Users className="size-4 text-muted" aria-hidden="true" />
            {car.places} places
          </li>
        </ul>
      </div>
    </article>
  );
}
