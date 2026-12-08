// Le SEUL fichier qui appelle fetch et touche au localStorage.

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Émis quand l'API répond 401 alors qu'on envoyait un token (expiré ou invalide).
export const SESSION_EXPIRED_EVENT = "rentcar:session-expiree";

// Fichier servi par l'API (photos téléversées) : "/uploads/..." → "http://localhost:5000/uploads/...".
export const fichierUrl = (chemin) => new URL(chemin, API_URL).href;

// Requête avec le token ; renvoie la réponse brute (fetch) ou lève une erreur en français.
async function envoyer(path, { method = "GET", body, headers } = {}) {
  const token = localStorage.getItem("token");
  const formulaire = body instanceof FormData;

  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        ...headers,
        ...(body && !formulaire && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? (formulaire ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new Error("Impossible de joindre le serveur. Vérifiez que l'API est démarrée.");
  }

  if (!res.ok) {
    const result = await res.json().catch(() => ({}));
    if (res.status === 401 && token) {
      clearSession();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    const erreur = new Error(result.message || "Erreur serveur.");
    erreur.status = res.status;
    erreur.code = result.code; // ex. "PROFIL_INCOMPLET"
    throw erreur;
  }
  return res;
}

// body : un objet (envoyé en JSON) ou un FormData (fichiers ; le navigateur fixe le Content-Type).
export async function apiRequest(path, options) {
  const res = await envoyer(path, options);
  return res.json().catch(() => ({}));
}

// "/bookings/mine" + { statut: "confirmee", page: 2, q: "" } → "/bookings/mine?statut=confirmee&page=2"
// (les valeurs vides sont omises).
export function avecParams(path, params = {}) {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== "" && v !== undefined && v !== null) query.set(k, v);
  const s = query.toString();
  return s ? `${path}?${s}` : path;
}

// ---------- Fichiers protégés (PDF, CSV, pièce d'identité) ----------

// Télécharge un fichier qui demande le token (reçu PDF, export CSV/PDF).
// Un simple <a href> n'enverrait pas l'en-tête Authorization.
// On demande le fichier en JSON (contenu en base64) : les gestionnaires de téléchargement
// (IDM, FDM…) interceptent les réponses PDF/CSV et feraient échouer la requête.
export async function telecharger(path, nomParDefaut) {
  const res = await envoyer(path, { headers: { Accept: "application/json" } });
  const { nom = nomParDefaut, type, contenu } = await res.json();
  const octets = Uint8Array.from(atob(contenu), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([octets], { type }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Image privée (pièce d'identité) : renvoie une URL locale "blob:" à libérer avec URL.revokeObjectURL.
export async function imagePrivee(path) {
  const res = await envoyer(path);
  return URL.createObjectURL(await res.blob());
}

// ---------- Avis (reviews) ----------

// Les lectures passent par useFetch comme le reste du site :
//   "/reviews/car/:carId" (public), "/reviews/mine" (client), "/reviews" (admin), "/reviews/agence".

// Client : donner un avis sur une location terminée → { review }.
export const createReview = ({ booking, note, commentaire }) =>
  apiRequest("/reviews", { method: "POST", body: { booking, note, commentaire } });

// Auteur de l'avis ou admin → { message }.
export const deleteReview = (id) => apiRequest(`/reviews/${id}`, { method: "DELETE" });

// ---------- Session ----------

export function saveSession({ token, user }) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

// Après une modification du profil : on garde le token, on remplace l'utilisateur.
export function saveUser(user) {
  localStorage.setItem("user", JSON.stringify(user));
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export const hasSession = () => Boolean(localStorage.getItem("token") && getStoredUser());

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

// ---------- Préférences (thème, barre latérale) ----------

export const getPreference = (key) => localStorage.getItem(`pref:${key}`);
export const savePreference = (key, value) => localStorage.setItem(`pref:${key}`, value);
