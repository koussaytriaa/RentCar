// Le SEUL fichier qui appelle fetch et touche au localStorage.

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Émis quand l'API répond 401 alors qu'on envoyait un token (expiré ou invalide).
export const SESSION_EXPIRED_EVENT = "rentcar:session-expiree";

// Fichier servi par l'API (photos téléversées) : "/uploads/..." → "http://localhost:5000/uploads/...".
export const fichierUrl = (chemin) => new URL(chemin, API_URL).href;

// body : un objet (envoyé en JSON) ou un FormData (fichiers ; le navigateur fixe le Content-Type).
export async function apiRequest(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("token");
  const formulaire = body instanceof FormData;

  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body && !formulaire && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? (formulaire ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new Error("Impossible de joindre le serveur. Vérifiez que l'API est démarrée.");
  }

  const result = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      clearSession();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    throw new Error(result.message || "Erreur serveur.");
  }
  return result;
}

// ---------- Avis (reviews) ----------

// Les lectures passent par useFetch comme le reste du site :
//   "/reviews/car/:carId" (public), "/reviews/mine" (client), "/reviews" (admin).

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

// ---------- Préférences (thème) ----------

export const getPreference = (key) => localStorage.getItem(`pref:${key}`);
export const savePreference = (key, value) => localStorage.setItem(`pref:${key}`, value);
