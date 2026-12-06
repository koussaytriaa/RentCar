import Card from "./ui/Card";

// Tuile de chiffre clé : libellé, valeur, détail. `alerte` signale ce qui attend
// une action (bordure ambre + point) ; `href` rend toute la tuile cliquable.
export default function StatCard({ label, value, detail, icon: Icon, alerte = false, href }) {
  const contenu = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink/80">{label}</p>
        {Icon && <Icon className={`size-5 ${alerte ? "text-accent-ink" : "text-muted"}`} aria-hidden="true" />}
      </div>
      <p className="mt-3 font-stretch-semi-expanded text-4xl font-bold tracking-tight">{value}</p>
      {detail && <p className="mt-1.5 text-sm text-muted">{detail}</p>}
    </>
  );

  const classes = `relative p-5 ${alerte ? "border-accent/45" : ""}`;

  if (!href) return <Card className={classes}>{contenu}</Card>;

  return (
    <Card className={`${classes} transition-[translate,border-color] duration-200 ease-out-strong hover:-translate-y-0.5 hover:border-ink/25`}>
      <a href={href} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent">
        <span className="sr-only">{label} : voir le détail</span>
      </a>
      {contenu}
    </Card>
  );
}
