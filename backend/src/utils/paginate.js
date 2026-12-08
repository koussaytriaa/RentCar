import { escapeRegex } from "./validate.js";

const LIMITE_MAX = 100;

// Lit ?page=2&limit=10&sort=-createdAt dans la requête.
// `triables` : champs autorisés pour le tri (liste blanche : on ne trie pas sur n'importe quoi).
// sort="prixTotal" → croissant, sort="-prixTotal" → décroissant.
export function lirePagination(query, { triables = ["createdAt"], triParDefaut = "-createdAt", limite = 10 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(LIMITE_MAX, Math.max(1, Number.parseInt(query.limit, 10) || limite));

  // Tri demandé, ou tri par défaut si le champ n'est pas dans la liste blanche.
  let tri = typeof query.sort === "string" ? query.sort : triParDefaut;
  if (!triables.includes(tri.replace(/^-/, ""))) tri = triParDefaut;
  const champ = tri.replace(/^-/, "");
  const ordre = tri.startsWith("-") ? -1 : 1;

  // _id en second critère : l'ordre reste stable d'une page à l'autre.
  return { page, limit, skip: (page - 1) * limit, sort: { [champ]: ordre, _id: -1 } };
}

// Texte de recherche ?q=... → RegExp insensible à la casse (ou null si vide).
export function lireRecherche(query) {
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  return q ? new RegExp(escapeRegex(q), "i") : null;
}

// Exécute la requête paginée et renvoie { items, total, page, pages }.
// `preparer` permet d'ajouter populate/select à la requête.
export async function paginer(Model, filtre, pagination, preparer = (q) => q) {
  const { page, limit, skip, sort } = pagination;
  const [items, total] = await Promise.all([
    preparer(Model.find(filtre).sort(sort).skip(skip).limit(limit)),
    Model.countDocuments(filtre),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}
