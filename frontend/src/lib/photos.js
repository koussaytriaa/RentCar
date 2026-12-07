// Prépare une photo avant l'envoi : une photo de téléphone (4 000 px, 5 à 12 Mo)
// devient une image de 1 600 px au plus, en WebP (JPEG si le navigateur ne sait pas
// encoder le WebP), soit quelques centaines de Ko. L'orientation EXIF est appliquée.
const COTE_MAX = 1600;
const QUALITE = 0.85;

export const TYPES_PHOTO = ["image/jpeg", "image/png", "image/webp"];

const versBlob = (canvas, type) => new Promise((resolve) => canvas.toBlob(resolve, type, QUALITE));

export async function preparerPhoto(fichier) {
  let image;
  try {
    image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`« ${fichier.name} » n'est pas une image lisible (JPEG, PNG ou WebP).`);
  }
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * echelle);
  canvas.height = Math.round(image.height * echelle);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  const webp = await versBlob(canvas, "image/webp");
  if (webp?.type === "image/webp") return { blob: webp, nom: "photo.webp" };
  const jpeg = await versBlob(canvas, "image/jpeg");
  if (!jpeg) throw new Error(`« ${fichier.name} » n'a pas pu être préparée.`);
  return { blob: jpeg, nom: "photo.jpg" };
}
