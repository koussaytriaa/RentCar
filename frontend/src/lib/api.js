// Le SEUL fichier qui appelle fetch et touche au localStorage.

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Émis quand l'API répond 401 alors qu'on envoyait un token (expiré ou invalide).
export const SESSION_EXPIRED_EVENT = "rentcar:session-expiree";

export async function apiRequest(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("token");

  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? JSON.stringify(body) : undefined,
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
