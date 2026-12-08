// Chaînes de classes Tailwind partagées (écrites en entier pour que Tailwind les génère).

export const wrap = "mx-auto w-full max-w-7xl px-5 sm:px-8";

export const glass = "rounded-2xl border border-ink/10 bg-surface/70 backdrop-blur-xl";

export const champ =
  "w-full rounded-xl border border-ink/15 bg-surface/60 px-4 text-[15px] text-ink " +
  "placeholder:text-muted/70 transition-[border-color,box-shadow] duration-150 " +
  "focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

export const champErreur = "border-danger/70 focus:border-danger focus:ring-danger/25";

export const label = "mb-1.5 block text-sm font-medium text-ink/90";

export const titrePage = "font-stretch-expanded text-3xl font-extrabold tracking-tight sm:text-4xl";

export const titreSection = "font-stretch-semi-expanded text-xl font-bold tracking-tight";

export const messageErreur =
  "rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger";

export const messageSucces = "rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok";

// ---------- Espaces connectés (tableaux de bord) ----------

// Panneau plein (pas de flou) : lisible sur le fond uni des tableaux de bord.
export const panneau = "rounded-2xl border border-ink/10 bg-surface";

// Titre de page dans un espace connecté (plus compact que titrePage).
export const titreEspace = "font-stretch-expanded text-2xl font-extrabold tracking-tight sm:text-3xl";

// Lien texte ambre.
export const lienTexte = "font-semibold text-accent-ink underline-offset-4 hover:underline";
