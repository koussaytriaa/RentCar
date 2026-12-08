import { Link } from "react-router-dom";
import { TrendingDown, TrendingUp } from "lucide-react";
import { panneau } from "../styles";

// Tuile de chiffre clé : libellé, valeur, détail, et une comparaison qui a un sens
// (« +12 % vs mois dernier »). `alerte` signale ce qui attend une action (bordure ambre) ;
// `to` rend toute la tuile cliquable (lien vers la liste filtrée).
export default function StatCard({ label, value, detail, icon: Icon, alerte = false, to, evolution, periode }) {
  const contenu = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink/80">{label}</p>
        {Icon && (
          <span className={`grid size-9 place-items-center rounded-xl ${alerte ? "bg-accent/15 text-accent-ink" : "bg-ink/5 text-muted"}`}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-2 font-stretch-expanded text-3xl font-extrabold tracking-tight tabular-nums">{value}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
        {evolution !== undefined && evolution !== null && (
          <span className={`inline-flex items-center gap-1 font-semibold ${evolution >= 0 ? "text-ok" : "text-danger"}`}>
            {evolution >= 0 ? <TrendingUp className="size-4" aria-hidden="true" /> : <TrendingDown className="size-4" aria-hidden="true" />}
            {evolution > 0 ? "+" : ""}
            {evolution} %
            {periode && <span className="font-normal text-muted">{periode}</span>}
          </span>
        )}
        {detail && <span className="text-muted">{detail}</span>}
      </div>
    </>
  );

  const classes = `${panneau} relative p-5 ${alerte ? "border-accent/50" : ""}`;
  if (!to) return <div className={classes}>{contenu}</div>;

  return (
    <div className={`${classes} transition-colors hover:border-ink/25`}>
      <Link
        to={to}
        className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-accent"
        aria-label={`${label} : ${value}. Voir le détail`}
      />
      {contenu}
    </div>
  );
}
