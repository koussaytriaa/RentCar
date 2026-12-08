import { fichierUrl } from "./api";

// Trois sortes d'images en base :
// - "/uploads/cars/<nom>" : photo téléversée par une agence, servie par l'API ;
// - "/cars/<nom>.webp" : photo du seed, dans src/assets/cars (optimisée et hachée par Vite) ;
// - une URL http(s), utilisée telle quelle (anciennes annonces).
// Tout autre chemin ne correspond à rien.
const CAR_IMAGES = import.meta.glob("../assets/cars/*.webp", { eager: true, import: "default" });

export function carImageUrl(src) {
  if (typeof src !== "string" || !src) return null;
  if (/^\/uploads\/cars\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(src)) return fichierUrl(src);
  if (/^https?:\/\//i.test(src)) return src;
  const m = /^\/cars\/([\w-]+\.webp)$/.exec(src);
  return m ? CAR_IMAGES[`../assets/cars/${m[1]}`] || null : null;
}

export const firstCarImage = (car) => carImageUrl(car?.images?.[0]);

// Photo de profil : "/uploads/avatars/<nom>" servie par l'API, sinon null (avatar par défaut).
export function avatarUrl(photo) {
  return typeof photo === "string" && /^\/uploads\/avatars\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(photo)
    ? fichierUrl(photo)
    : null;
}
