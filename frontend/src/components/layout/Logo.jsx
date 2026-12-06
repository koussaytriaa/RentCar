import { Link } from "react-router-dom";

// Mot-symbole : deux bandes obliques (traînées de phares) + "RentCar" en Archivo large.
export default function Logo({ className = "" }) {
  return (
    <Link
      to="/accueil"
      className={`group inline-flex h-11 items-center gap-2.5 rounded-lg ${className}`}
      aria-label="RentCar, accueil"
    >
      <svg viewBox="0 0 36 20" className="h-4 w-7 text-accent" aria-hidden="true">
        <path d="M0 20 L12 0 H22 L10 20 Z" fill="currentColor" />
        <path d="M16 20 L28 0 H36 L24 20 Z" fill="currentColor" opacity=".5" />
      </svg>
      <span className="font-stretch-expanded text-lg font-extrabold tracking-tight">RentCar</span>
    </Link>
  );
}
