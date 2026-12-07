import mongoose from "mongoose";

const DAY_MS = 24 * 60 * 60 * 1000;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_REGEX = /^\+?[0-9 ]{8,20}$/;

export const isValidId = (id) => typeof id === "string" && mongoose.isValidObjectId(id);

export const isNonEmptyString = (value, max = 200) =>
  typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;

// Échappe une saisie utilisateur avant de la mettre dans une RegExp.
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "2026-12-24" → Date à minuit UTC. Renvoie null si le format ou la date est invalide
// (refuse aussi les dates impossibles comme 2026-02-30).
export function parseDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date;
}

// Le jour calendaire d'aujourd'hui (fuseau du serveur), au même format que parseDay.
export function today() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

// Nombre de jours de location : du 10 au 12 = 2 jours.
export const daysBetween = (start, end) => Math.round((end - start) / DAY_MS);

// Photo téléversée par une agence : nom aléatoire généré par le serveur (utils/uploads.js).
export const PHOTO_TELEVERSEE = /^\/uploads\/cars\/[a-f0-9]{32}\.(?:jpg|png|webp)$/;

// Image acceptée : photo téléversée, photo du catalogue livrée avec le site
// ("/cars/x.webp", servie par le frontend), ou URL http(s) absolue.
export function isImageUrl(value) {
  if (typeof value !== "string" || value.length > 500) return false;
  if (PHOTO_TELEVERSEE.test(value)) return true;
  if (/^\/cars\/[\w-]+\.webp$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
