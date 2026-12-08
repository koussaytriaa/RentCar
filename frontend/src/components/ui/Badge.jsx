import { STATUTS } from "../../lib/constants";

const TONES = {
  accent: "border-accent/40 bg-accent/12 text-accent-ink",
  ok: "border-ok/35 bg-ok/10 text-ok",
  danger: "border-danger/35 bg-danger/10 text-danger",
  muted: "border-ink/15 bg-ink/5 text-muted",
  info: "border-info/35 bg-info/10 text-info",
  neutre: "border-ink/20 bg-ink/8 text-ink/80",
};

// <Badge statut="en_attente" /> ou <Badge tone="ok">Texte</Badge>
export default function Badge({ statut, tone, children, className = "" }) {
  const info = statut ? STATUTS[statut] : null;
  const finalTone = tone || info?.tone || "muted";
  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap ${TONES[finalTone]} ${className}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children || info?.label || statut}
    </span>
  );
}
