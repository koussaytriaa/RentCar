import { useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { gsap, useGSAP, MOTION_OK } from "../lib/gsap";
import { formatNombre, formatPrix } from "../lib/format";

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

// Graduations "rondes" : 4 intervalles environ, pas de 1, 2, 2,5 ou 5 × 10^n.
function echelle(max) {
  if (max <= 0) return { haut: 1000, ticks: [0, 250, 500, 750, 1000] };
  const brut = max / 4;
  const mag = 10 ** Math.floor(Math.log10(brut));
  const r = brut / mag;
  const pas = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
  const haut = Math.ceil(max / pas) * pas;
  const ticks = [];
  for (let v = 0; v <= haut + pas / 2; v += pas) ticks.push(v);
  return { haut, ticks };
}

// Colonnes du chiffre d'affaires mensuel : une seule série, donc pas de légende
// (le titre de la carte dit ce qui est tracé). Survol ou focus clavier : infobulle.
// Le tableau sous le graphique donne les mêmes valeurs sans survol.
export default function RevenueChart({ data }) {
  const ref = useRef(null);
  const [actif, setActif] = useState(null);

  const { haut, ticks } = useMemo(() => echelle(Math.max(0, ...data.map((d) => d.total))), [data]);
  const formatTick = (v) => (haut >= 10000 ? compact.format(v) : formatNombre(v));
  const pct = (v) => `${(v / haut) * 100}%`;

  // Étiquettes directes, avec parcimonie : le dernier mois et le meilleur mois.
  const etiquetes = useMemo(() => {
    const max = Math.max(...data.map((d) => d.total));
    const set = new Set([data.length - 1]);
    if (max > 0) set.add(data.findIndex((d) => d.total === max));
    return set;
  }, [data]);

  // Les colonnes poussent depuis la ligne de base, une seule fois au montage.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from("[data-bar]", {
          scaleY: 0,
          transformOrigin: "50% 100%",
          duration: 0.5,
          ease: "power3.out",
          stagger: 0.04,
          delay: 0.1,
          clearProps: "transform",
        });
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  const vide = data.every((d) => d.total === 0);

  return (
    <div ref={ref}>
      {/* mt-14 : place pour l'infobulle de la plus haute colonne, sans recouvrir le texte au-dessus. */}
      <div className="relative mt-14 flex gap-3">
        {/* Axe vertical */}
        <div aria-hidden="true" className="relative h-52 w-12 shrink-0 sm:h-60 lg:h-72">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 translate-y-1/2 text-xs text-muted tabular-nums"
              style={{ bottom: pct(t) }}
            >
              {formatTick(t)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-52 sm:h-60 lg:h-72">
            {/* Grille : filets pleins, discrets ; la ligne de base un cran plus marquée. */}
            {ticks.map((t) => (
              <div
                key={t}
                aria-hidden="true"
                className={`absolute inset-x-0 h-px ${t === 0 ? "bg-ink/25" : "bg-ink/8"}`}
                style={{ bottom: pct(t) }}
              />
            ))}

            {vide && (
              <p className="absolute inset-x-0 top-1/3 text-center text-sm text-muted">
                Aucune location confirmée sur ces six mois.
              </p>
            )}

            <ol className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
              {data.map((d, i) => {
                const montre = actif === i;
                const alignement = i === 0 ? "left-0" : i === data.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2";
                return (
                  <li
                    key={d.mois}
                    tabIndex={0}
                    aria-label={`${d.mois} : ${formatPrix(d.total)}`}
                    onPointerEnter={() => setActif(i)}
                    onPointerLeave={() => setActif(null)}
                    onFocus={() => setActif(i)}
                    onBlur={() => setActif(null)}
                    className="group relative flex cursor-default items-end justify-center rounded-md outline-offset-0 transition-colors duration-150 hover:bg-ink/5 focus-visible:bg-ink/5"
                  >
                    <div
                      data-bar
                      className="w-[min(24px,60%)] rounded-t-[4px] bg-serie transition-[filter] duration-150 group-hover:brightness-115 group-focus-visible:brightness-115"
                      style={{ height: pct(d.total) }}
                    />
                    {etiquetes.has(i) && !montre && d.total > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold whitespace-nowrap tabular-nums"
                        style={{ bottom: `calc(${pct(d.total)} + 6px)` }}
                      >
                        {formatNombre(d.total)}
                      </span>
                    )}
                    {montre && (
                      <div
                        role="presentation"
                        className={`pointer-events-none absolute z-10 rounded-lg border border-ink/10 bg-surface px-3 py-2 whitespace-nowrap shadow-lg shadow-black/20 ${alignement}`}
                        style={{ bottom: `calc(${pct(d.total)} + 10px)` }}
                      >
                        <p className="text-sm font-bold tabular-nums">{formatPrix(d.total)}</p>
                        <p className="text-xs text-muted">{d.mois}</p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Axe horizontal */}
          <ol
            aria-hidden="true"
            className="mt-2 grid text-center text-xs text-muted"
            style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
          >
            {data.map((d) => (
              <li key={d.mois} className="truncate">
                {/* Sur téléphone, le mois seul ("août") : "août 26" ne tient pas dans la colonne. */}
                <span className="sm:hidden">{d.mois.split(" ")[0]}</span>
                <span className="hidden sm:inline">{d.mois}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <details className="group mt-5 text-sm">
        <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg font-medium text-ink/75 hover:text-ink [&::-webkit-details-marker]:hidden">
          Voir les montants en tableau
          <ChevronDown className="size-4 transition-transform duration-200 ease-out-strong group-open:rotate-180" aria-hidden="true" />
        </summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead>
            <tr className="border-b border-ink/10 text-muted">
              <th scope="col" className="py-2 font-medium">Mois</th>
              <th scope="col" className="py-2 text-right font-medium">Chiffre d'affaires</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.mois} className="border-b border-ink/5">
                <td className="py-2">{d.mois}</td>
                <td className="py-2 text-right tabular-nums">{formatPrix(d.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
