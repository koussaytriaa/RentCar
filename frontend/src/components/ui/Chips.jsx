// Groupe de filtres en pastilles (un seul choix actif, aria-pressed).
// options : [{ value, label, count? }]. Avec `legend` : <fieldset> ; sinon groupe nommé par `label`.
export default function Chips({ legend, label, options, value, onChange }) {
  const boutons = (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const actif = value === o.value;
        return (
          <button
            key={o.value || "tous"}
            type="button"
            aria-pressed={actif}
            onClick={() => onChange(o.value)}
            className={`h-11 rounded-full border px-4 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
              actif
                ? "border-accent bg-accent text-on-accent"
                : "border-ink/15 bg-surface/50 text-ink/80 hover:border-ink/30 hover:text-ink"
            }`}
          >
            {o.label}
            {o.count !== undefined && <span className="ml-1 tabular-nums opacity-75">({o.count})</span>}
          </button>
        );
      })}
    </div>
  );

  if (legend) {
    return (
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink/90">{legend}</legend>
        {boutons}
      </fieldset>
    );
  }
  return (
    <div role="group" aria-label={label}>
      {boutons}
    </div>
  );
}
