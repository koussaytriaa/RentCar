// Les photos du seed sont dans src/assets/cars (optimisées et hachées par Vite).
// En base, elles sont référencées par "/cars/<nom>.webp" ; une URL http(s) saisie
// par une agence est utilisée telle quelle. Tout autre chemin ne correspond à rien.
const CAR_IMAGES = import.meta.glob("../assets/cars/*.webp", { eager: true, import: "default" });

export function carImageUrl(src) {
  if (typeof src !== "string" || !src) return null;
  if (/^https?:\/\//i.test(src)) return src;
  const m = /^\/cars\/([\w-]+\.webp)$/.exec(src);
  return m ? CAR_IMAGES[`../assets/cars/${m[1]}`] || null : null;
}

export const firstCarImage = (car) => carImageUrl(car?.images?.[0]);
