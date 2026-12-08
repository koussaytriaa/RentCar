import { Check } from "lucide-react";
import { formatDate, formatDateHeure } from "../lib/format";

const POINTS = {
  ok: "bg-ok text-white",
  danger: "bg-danger text-white",
  accent: "bg-accent text-on-accent",
  info: "bg-info text-white",
  muted: "bg-ink/10 text-muted",
};

// Chronologie verticale des statuts d'une réservation (voir chronologie() dans lib/bookings.js).
// C'est une vraie suite d'étapes : la liste est ordonnée (<ol>).
export default function Timeline({ etapes }) {
  return (
    <ol className="relative">
      {etapes.map((e, i) => {
        const fait = e.etat === "fait";
        return (
          <li key={`${e.titre}-${i}`} className="relative flex gap-4 pb-6 last:pb-0">
            {/* Trait vertical entre deux points */}
            {i < etapes.length - 1 && (
              <span aria-hidden="true" className={`absolute top-8 bottom-0 left-[15px] w-0.5 ${fait ? "bg-ink/20" : "border-l-2 border-dashed border-ink/15"}`} />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-surface ${
                fait ? POINTS[e.tone] : "border-2 border-dashed border-ink/25 bg-surface"
              }`}
            >
              {fait && <Check className="size-4" />}
            </span>
            <div className="pt-1">
              <p className={`font-semibold ${fait ? "" : "text-muted"}`}>
                {e.titre}
                <span className="sr-only">{fait ? " (fait)" : " (à venir)"}</span>
              </p>
              <p className="text-sm text-muted">
                {e.date ? (e.jour ? formatDate(e.date) : formatDateHeure(e.date)) : null}
                {e.date && e.detail ? ", " : ""}
                {e.detail}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
