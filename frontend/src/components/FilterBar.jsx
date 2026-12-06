import Chips from "./ui/Chips";
import Select from "./ui/Select";
import { formatNombre } from "../lib/format";

const TRIS = [
  { value: "recent", label: "Les plus récentes" },
  { value: "prix_asc", label: "Prix croissant" },
  { value: "prix_desc", label: "Prix décroissant" },
  { value: "annee", label: "Année (récente d'abord)" },
];

// Affinage instantané (côté client) de la liste déjà chargée.
export default function FilterBar({ filters, dispatch, options, prixPlafond }) {
  const set = (field, value) => dispatch({ type: "set", field, value });
  const prixMax = filters.prixMax || prixPlafond;
  const actifs = filters.carburant || filters.boite || filters.prixMax;

  return (
    <div className="grid gap-6 rounded-2xl border border-ink/10 bg-surface/50 p-5 backdrop-blur-xl md:grid-cols-2 md:items-end md:gap-x-10">
      <Chips
        legend="Carburant"
        value={filters.carburant}
        onChange={(v) => set("carburant", v)}
        options={[{ value: "", label: "Tous" }, ...(options?.carburants || []).map((c) => ({ value: c, label: c }))]}
      />
      <Chips
        legend="Boîte"
        value={filters.boite}
        onChange={(v) => set("boite", v)}
        options={[{ value: "", label: "Toutes" }, ...(options?.boites || []).map((b) => ({ value: b, label: b }))]}
      />
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <label htmlFor="prix-max" className="text-sm font-medium text-ink/90">
            Prix maximum
          </label>
          <span className="text-sm tabular-nums text-muted">{formatNombre(prixMax)} DT / jour</span>
        </div>
        <input
          id="prix-max"
          type="range"
          min={50}
          max={prixPlafond}
          step={10}
          value={prixMax}
          onChange={(e) => set("prixMax", Number(e.target.value) >= prixPlafond ? "" : e.target.value)}
          className="h-10 w-full cursor-pointer"
        />
      </div>
      <div className="flex items-end gap-2">
        <Select
          label="Trier par"
          value={filters.tri}
          onChange={(e) => set("tri", e.target.value)}
          options={TRIS}
          className="flex-1"
        />
      </div>
      {actifs && (
        <button
          type="button"
          onClick={() => dispatch({ type: "reset_affinage" })}
          className="h-11 justify-self-start text-sm font-semibold text-accent-ink underline-offset-4 hover:underline md:col-span-2"
        >
          Effacer les filtres
        </button>
      )}
    </div>
  );
}
