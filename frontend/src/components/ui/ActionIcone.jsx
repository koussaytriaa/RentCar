import { Link } from "react-router-dom";

// Bouton icône d'une ligne de tableau (libellé lu par les lecteurs d'écran).
export default function ActionIcone({ label, icon: Icone, onClick, to, danger = false }) {
  const classes = `grid size-10 place-items-center rounded-xl transition-colors ${
    danger ? "text-danger hover:bg-danger/10" : "text-ink/70 hover:bg-ink/5 hover:text-ink"
  }`;
  const contenu = (
    <>
      <Icone className="size-[18px]" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </>
  );
  return to ? (
    <Link to={to} title={label} className={classes}>
      {contenu}
    </Link>
  ) : (
    <button type="button" title={label} onClick={onClick} className={classes}>
      {contenu}
    </button>
  );
}
