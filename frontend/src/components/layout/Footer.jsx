import { Link } from "react-router-dom";
import Logo from "./Logo";
import { wrap } from "../../styles";

const ANNEE = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-ink/10">
      <div className={`${wrap} flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between`}>
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Des agences de location tunisiennes vérifiées, et un seul endroit pour comparer et réserver.
          </p>
        </div>
        <nav aria-label="Liens du pied de page" className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
          <Link to="/accueil" className="inline-flex h-11 items-center text-ink/75 hover:text-ink">
            Trouver une voiture
          </Link>
          <Link to="/inscription" className="inline-flex h-11 items-center text-ink/75 hover:text-ink">
            Proposer ma flotte
          </Link>
          <Link to="/login" className="inline-flex h-11 items-center text-ink/75 hover:text-ink">
            Espace agence
          </Link>
        </nav>
      </div>
      <div className={wrap}>
        <p className="border-t border-ink/10 py-5 text-xs text-muted">
          © {ANNEE} RentCar, projet universitaire LI3. Images générées par IA avec Figma, voitures détourées avec Adobe.
        </p>
      </div>
    </footer>
  );
}
