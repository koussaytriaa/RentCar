import { useEffect, useId, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { SkeletonRows } from "./Skeleton";
import EmptyState, { ErrorState } from "./EmptyState";
import { champ } from "../../styles";

// ---------- Recherche ----------

// Champ de recherche : la requête part 350 ms après la dernière frappe (pas à chaque lettre).
export function SearchInput({ value, onChange, placeholder = "Rechercher…", label = "Rechercher", className = "" }) {
  const id = useId();
  const [texte, setTexte] = useState(value);

  // La valeur de l'URL change (bouton « Effacer les filtres ») → le champ suit.
  const [precedente, setPrecedente] = useState(value);
  if (value !== precedente) {
    setPrecedente(value);
    setTexte(value);
  }

  useEffect(() => {
    if (texte === value) return undefined;
    const t = setTimeout(() => onChange(texte.trim()), 350);
    return () => clearTimeout(t);
  }, [texte, value, onChange]);

  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id={id}
        type="search"
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        placeholder={placeholder}
        className={`${champ} h-11 pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden`}
      />
      {texte && (
        <button
          type="button"
          onClick={() => {
            setTexte("");
            onChange("");
          }}
          aria-label="Effacer la recherche"
          className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

// ---------- Pastilles de filtre avec compteurs ----------

// options : [{ value, label, compteur? }] ; compteurs : { en_attente: 3, ... , tous: 10 }
export function FilterTabs({ options, value, onChange, compteurs, label = "Filtrer" }) {
  return (
    <div role="group" aria-label={label} className="relative -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {options.map((o) => {
        const actif = value === o.value;
        const n = compteurs?.[o.compteur || o.value];
        return (
          <button
            key={o.value || "tous"}
            type="button"
            aria-pressed={actif}
            onClick={() => onChange(o.value)}
            className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
              actif ? "bg-ink text-bg" : "text-ink/70 hover:bg-ink/5 hover:text-ink"
            }`}
          >
            {o.label}
            {n !== undefined && (
              <span className={`rounded-md px-1.5 text-xs tabular-nums ${actif ? "bg-bg/20" : "bg-ink/8"}`}>{n}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Pagination ----------

// unites : pluriel irrégulier (« avis » → « avis »), sinon unite + « s ».
export function Pagination({ page, pages, total, onPage, unite = "résultat", unites = `${unite}s` }) {
  if (!total) return null;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 px-4 py-3 text-sm">
      <p className="text-muted">
        {total} {total > 1 ? unites : unite}, page {page} sur {pages}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-10 items-center gap-1 rounded-lg px-3 font-medium hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Précédente
        </button>
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          className="inline-flex h-10 items-center gap-1 rounded-lg px-3 font-medium hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-40"
        >
          Suivante
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

// ---------- Tableau ----------

// colonnes : [{ cle, titre, tri?: "champ" (triable côté serveur), rendu: (ligne) => JSX,
//               className?: "hidden md:table-cell" (masquée sur téléphone), align?: "right" }]
// Sur téléphone, les colonnes secondaires sont masquées et le tableau défile dans sa boîte.
export default function DataTable({
  colonnes,
  lignes,
  loading,
  error,
  onRetry,
  sort,
  onSort,
  vide,
  caption,
  cle = (l) => l._id,
}) {
  const triActuel = sort?.replace(/^-/, "");
  const decroissant = sort?.startsWith("-");

  const enTete = (c) => {
    const alignement = c.align === "right" ? "text-right" : "text-left";
    if (!c.tri || !onSort)
      return (
        <th key={c.cle} scope="col" className={`px-4 py-3 font-medium ${alignement} ${c.className || ""}`}>
          {c.titre}
        </th>
      );
    const actif = triActuel === c.tri;
    const Icone = actif ? (decroissant ? ArrowDown : ArrowUp) : ArrowUpDown;
    return (
      <th
        key={c.cle}
        scope="col"
        aria-sort={actif ? (decroissant ? "descending" : "ascending") : "none"}
        className={`px-2 py-1.5 font-medium ${alignement} ${c.className || ""}`}
      >
        <button
          type="button"
          // 1er clic : décroissant (le plus récent / le plus cher d'abord), 2e clic : croissant.
          onClick={() => onSort(actif && decroissant ? c.tri : `-${c.tri}`)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2 hover:bg-ink/5 hover:text-ink ${actif ? "text-ink" : ""}`}
        >
          {c.titre}
          <Icone className={`size-3.5 ${actif ? "text-accent-ink" : "opacity-50"}`} aria-hidden="true" />
        </button>
      </th>
    );
  };

  // Premier chargement : squelette. Rechargement (page suivante) : on garde les lignes, en grisé.
  const premierChargement = loading && !lignes;

  // relative : les textes sr-only (position absolue) restent dans la boîte qui défile,
  // sinon ils élargissent toute la page sur téléphone.
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-ink/10 text-muted">{colonnes.map(enTete)}</tr>
        </thead>
        <tbody className={loading && lignes ? "opacity-60 transition-opacity" : ""}>
          {premierChargement ? (
            <SkeletonRows colonnes={colonnes.length} />
          ) : error && !lignes ? (
            <tr>
              <td colSpan={colonnes.length}>
                <ErrorState message={error} onRetry={onRetry} />
              </td>
            </tr>
          ) : lignes?.length === 0 ? (
            <tr>
              <td colSpan={colonnes.length}>{vide || <EmptyState titre="Aucun résultat" />}</td>
            </tr>
          ) : (
            lignes?.map((ligne) => (
              <tr key={cle(ligne)} className="border-b border-ink/5 transition-colors last:border-0 hover:bg-ink/[0.03]">
                {colonnes.map((c) => (
                  <td
                    key={c.cle}
                    className={`px-4 py-3 align-middle ${c.align === "right" ? "text-right tabular-nums" : ""} ${c.className || ""}`}
                  >
                    {c.rendu(ligne)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
