import { ChevronDown } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatNombre } from "../../lib/format";

// Colonnes par mois (Recharts). Règles de lisibilité suivies :
// - UN seul axe vertical : deux grandeurs d'unités différentes (DT et nombre) = deux graphiques ;
// - une seule série → pas de légende (le titre de la carte dit ce qui est tracé) ;
//   deux séries → légende visible (la couleur n'est jamais le seul repère) ;
// - infobulle au survol ET au clavier, tableau des valeurs juste dessous.
// Couleurs : variables du thème (--serie ambre, --serie-2 bleu), paire validée pour le daltonisme.
//
//   <MonthlyChart data={serie} series={[{ cle: "revenu", label: "Chiffre d'affaires", format: formatPrix }]} />
const COULEURS = ["var(--serie)", "var(--serie-2)"];
const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

function Infobulle({ active, payload, label, series }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink/10 bg-surface px-3 py-2 shadow-lg shadow-black/20">
      <p className="text-xs text-muted">{label}</p>
      {payload.map((p, i) => (
        <p key={p.dataKey} className="mt-0.5 flex items-center gap-2 text-sm font-semibold tabular-nums">
          {series.length > 1 && <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: COULEURS[i] }} />}
          {series.length > 1 && <span className="font-normal text-muted">{series[i].label}</span>}
          {(series[i].format || formatNombre)(p.value)}
        </p>
      ))}
    </div>
  );
}

export default function MonthlyChart({ data, series, hauteur = 260, resume }) {
  const vide = data.every((d) => series.every((s) => !d[s.cle]));

  return (
    <div>
      {series.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-4 text-sm" aria-label="Légende">
          {series.map((s, i) => (
            <li key={s.cle} className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: COULEURS[i] }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}

      {/* role="img" + aria-label : un résumé lu par les lecteurs d'écran ; le détail est dans le tableau. */}
      <div role="img" aria-label={resume} className="relative" style={{ height: hauteur }}>
        {vide && (
          <p className="absolute inset-x-0 top-1/3 z-10 text-center text-sm text-muted">Pas encore de données sur cette période.</p>
        )}
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--ink)" strokeOpacity={0.08} />
            <XAxis
              dataKey="mois"
              tickLine={false}
              axisLine={{ stroke: "var(--ink)", strokeOpacity: 0.25 }}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              interval="preserveStartEnd"
            />
            <YAxis
              width={44}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              tickFormatter={(v) => (v >= 10000 ? compact.format(v) : formatNombre(v))}
            />
            <Tooltip
              cursor={{ fill: "var(--ink)", fillOpacity: 0.05 }}
              content={<Infobulle series={series} />}
              isAnimationActive={false}
            />
            {series.map((s, i) => (
              <Bar key={s.cle} dataKey={s.cle} name={s.label} fill={COULEURS[i]} radius={[4, 4, 0, 0]} maxBarSize={28} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <details className="group mt-3 text-sm">
        <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-lg font-medium text-ink/75 hover:text-ink [&::-webkit-details-marker]:hidden">
          Voir les valeurs en tableau
          <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <table className="mt-2 w-full max-w-md text-left">
          <thead>
            <tr className="border-b border-ink/10 text-muted">
              <th scope="col" className="py-2 font-medium">Mois</th>
              {series.map((s) => (
                <th key={s.cle} scope="col" className="py-2 text-right font-medium">{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.mois} className="border-b border-ink/5">
                <td className="py-2">{d.mois}</td>
                {series.map((s) => (
                  <td key={s.cle} className="py-2 text-right tabular-nums">{(s.format || formatNombre)(d[s.cle])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
