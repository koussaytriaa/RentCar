import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import Car from "../models/Car.js";
import { PHOTO_TELEVERSEE, escapeRegex } from "./validate.js";

// Deux stockages possibles pour les photos des agences :
// - Cloudinary si CLOUDINARY_URL est défini dans .env (production : le disque d'un
//   hébergeur est souvent effacé à chaque déploiement) ;
// - sinon le dossier local uploads/ (démo sans compte, rien à configurer).
// Les contrôleurs et la base ne changent pas : ils reçoivent une URL dans les deux cas.

// ---------- Disque local ----------

// backend/uploads par défaut (hors de src, ignoré par git) ; servi en lecture seule sur /uploads.
// UPLOADS_DIR permet un autre dossier (tests, disque séparé).
export const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../uploads");
const CARS_DIR = path.join(UPLOADS_DIR, "cars");
const NOM_PHOTO = /^[a-f0-9]{32}\.(?:jpg|png|webp)$/;
const DELAI_ORPHELINE = 24 * 60 * 60 * 1000;

// ---------- Cloudinary ----------

// CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name> (copiée depuis le tableau
// de bord Cloudinary). Une valeur mal formée arrête le démarrage : mieux vaut une erreur
// claire qu'un retour silencieux au disque local en production.
function lireCloudinaryUrl(valeur) {
  if (!valeur) return null;
  let url;
  try {
    url = new URL(valeur);
  } catch {
    url = null;
  }
  if (!url || url.protocol !== "cloudinary:" || !url.username || !url.password || !/^[\w-]+$/.test(url.hostname))
    throw new Error("CLOUDINARY_URL invalide : format attendu cloudinary://<api_key>:<api_secret>@<cloud_name>");
  return {
    apiKey: decodeURIComponent(url.username),
    apiSecret: decodeURIComponent(url.password),
    cloud: url.hostname,
  };
}

const CLOUDINARY = lireCloudinaryUrl(process.env.CLOUDINARY_URL);
export const STOCKAGE = CLOUDINARY ? "cloudinary" : "local";
const DOSSIER_CLOUD = "rentcar/cars";
const API_CLOUD = CLOUDINARY && `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloud}`;
const DELAI_RESEAU = 30 * 1000;
const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// Photo envoyée par ce serveur sur Cloudinary : même compte, même dossier, nom aléatoire.
// Le groupe 1 est l'identifiant Cloudinary (public_id) servant à la supprimer.
const PHOTO_CLOUD =
  CLOUDINARY &&
  new RegExp(
    `^https://res\\.cloudinary\\.com/${escapeRegex(CLOUDINARY.cloud)}/image/upload/(?:v\\d+/)?` +
      `(${DOSSIER_CLOUD}/[a-f0-9]{32})\\.(?:jpg|png|webp)$`
  );

// Signature d'une requête Cloudinary : paramètres triés "a=1&b=2" + secret, en SHA-1.
// (file, api_key et resource_type ne sont pas signés.)
export function signerCloudinary(params, apiSecret) {
  const chaine = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto.createHash("sha1").update(chaine + apiSecret).digest("hex");
}

async function appelCloudinary(chemin, params, fichier) {
  const signe = { ...params, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  if (fichier) form.append("file", fichier.blob, fichier.nom);
  for (const [k, v] of Object.entries(signe)) form.append(k, String(v));
  form.append("api_key", CLOUDINARY.apiKey);
  form.append("signature", signerCloudinary(signe, CLOUDINARY.apiSecret));

  const res = await fetch(`${API_CLOUD}${chemin}`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(DELAI_RESEAU),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Cloudinary ${res.status} : ${data.error?.message || "réponse invalide"}`);
  return data;
}

// Une voiture utilise-t-elle encore cette photo, quelle que soit la forme de son URL ?
const photoCloudUtilisee = (publicId) =>
  Car.exists({ images: { $regex: `/${escapeRegex(publicId)}\\.(?:jpg|png|webp)$` } });

async function supprimerCloudinary(publicId) {
  await appelCloudinary("/image/destroy", { public_id: publicId, invalidate: "true" });
}

// ---------- Vérification du format ----------

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Format réel d'après les premiers octets du fichier : le type annoncé par le
// navigateur et le nom d'origine ne sont pas fiables. null = refusé.
export function formatPhoto(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(PNG)) return "png";
  if (buf.length > 12 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP")
    return "webp";
  return null;
}

// ---------- Enregistrement ----------

// Nom aléatoire choisi par le serveur : l'extension (donc le Content-Type servi)
// vient du format vérifié par formatPhoto, jamais du nom envoyé par l'agence.
// Renvoie l'URL à placer dans `images` : "/uploads/cars/<nom>" ou "https://res.cloudinary.com/...".
export async function enregistrerPhoto(buf, ext) {
  const nom = crypto.randomBytes(16).toString("hex");

  if (CLOUDINARY) {
    const data = await appelCloudinary(
      "/image/upload",
      { public_id: `${DOSSIER_CLOUD}/${nom}` },
      { blob: new Blob([buf], { type: MIME[ext] }), nom: `${nom}.${ext}` }
    );
    if (typeof data.secure_url !== "string" || !PHOTO_CLOUD.test(data.secure_url))
      throw new Error(`Cloudinary : URL inattendue (${data.secure_url})`);
    return data.secure_url;
  }

  await fs.mkdir(CARS_DIR, { recursive: true });
  await fs.writeFile(path.join(CARS_DIR, `${nom}.${ext}`), buf, { flag: "wx" });
  return `/uploads/cars/${nom}.${ext}`;
}

// ---------- Photos de profil (avatars) ----------

// Toujours sur le disque local, dans uploads/avatars (servi en lecture seule sur /uploads).
const AVATARS_DIR = path.join(UPLOADS_DIR, "avatars");
export const AVATAR_URL = /^\/uploads\/avatars\/[a-f0-9]{32}\.(?:jpg|png|webp)$/;

// Enregistre l'avatar et renvoie son URL : l'utilisateur ne stocke que cette URL.
export async function enregistrerAvatar(buf, ext) {
  const nom = `${crypto.randomBytes(16).toString("hex")}.${ext}`;
  await fs.mkdir(AVATARS_DIR, { recursive: true });
  await fs.writeFile(path.join(AVATARS_DIR, nom), buf, { flag: "wx" });
  return `/uploads/avatars/${nom}`;
}

// Supprime l'ancien avatar (seulement un fichier créé par ce serveur).
export async function supprimerAvatar(url) {
  if (!AVATAR_URL.test(url || "")) return;
  await fs.rm(path.join(AVATARS_DIR, path.basename(url)), { force: true }).catch(() => {});
}

// ---------- Pièces d'identité (dossier PRIVÉ) ----------

// backend/private-uploads/pieces : ce dossier n'est PAS servi par express.static.
// Le fichier n'est lisible que par GET /api/users/:id/piece (titulaire ou admin).
export const PRIVATE_DIR = process.env.PRIVATE_UPLOADS_DIR
  ? path.resolve(process.env.PRIVATE_UPLOADS_DIR)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../private-uploads");
const PIECES_DIR = path.join(PRIVATE_DIR, "pieces");
const NOM_PIECE = /^[a-f0-9]{32}\.(?:jpg|png|webp)$/;

// Renvoie le NOM du fichier (pas une URL publique) à ranger dans User.pieceIdentite.
export async function enregistrerPiece(buf, ext) {
  const nom = `${crypto.randomBytes(16).toString("hex")}.${ext}`;
  await fs.mkdir(PIECES_DIR, { recursive: true });
  await fs.writeFile(path.join(PIECES_DIR, nom), buf, { flag: "wx" });
  return nom;
}

// Chemin absolu d'une pièce, ou null si le nom n'a pas le format attendu
// (empêche toute lecture hors du dossier, du type "../../.env").
export const cheminPiece = (nom) => (NOM_PIECE.test(nom || "") ? path.join(PIECES_DIR, nom) : null);

export async function supprimerPiece(nom) {
  const chemin = cheminPiece(nom);
  if (chemin) await fs.rm(chemin, { force: true }).catch(() => {});
}

export const MIME_PHOTO = MIME;

// ---------- Nettoyage ----------

// Après une modification ou une suppression : efface les photos téléversées qu'aucune
// voiture n'utilise plus (sur le disque, ou sur Cloudinary si elles y sont). Les URL
// externes et les photos du catalogue ne sont pas concernées. Une erreur ici ne fait
// pas échouer la requête.
export async function nettoyerPhotos(urls) {
  for (const url of urls) {
    const local = PHOTO_TELEVERSEE.test(url);
    const cloud = PHOTO_CLOUD ? PHOTO_CLOUD.exec(url) : null;
    if (!local && !cloud) continue;
    try {
      if (local) {
        if (await Car.exists({ images: url })) continue;
        await fs.rm(path.join(CARS_DIR, path.basename(url)), { force: true });
      } else {
        // Une même photo Cloudinary a plusieurs URL (avec ou sans version, autre extension) :
        // on cherche son identifiant dans toutes les voitures, pas l'URL exacte. Sinon une
        // agence pourrait enregistrer une variante de l'URL d'une autre agence, puis supprimer
        // sa voiture pour effacer la photo de l'autre.
        if (await photoCloudUtilisee(cloud[1])) continue;
        await supprimerCloudinary(cloud[1]);
      }
    } catch (err) {
      console.error(`Photo non supprimée (${url}) :`, err.message);
    }
  }
}

// Photos envoyées mais jamais enregistrées (formulaire abandonné, photo retirée avant
// publication) : effacées après 24 h si aucune voiture ne les utilise. Le délai laisse
// le temps de finir un formulaire. Renvoie le nombre de fichiers supprimés.
// Le disque local est toujours balayé (photos d'avant le passage à Cloudinary).
export async function nettoyerPhotosOrphelines() {
  let supprimees = await orphelinesLocales();
  if (CLOUDINARY) supprimees += await orphelinesCloudinary();
  return supprimees;
}

async function orphelinesLocales() {
  let noms;
  try {
    noms = await fs.readdir(CARS_DIR);
  } catch (err) {
    if (err.code === "ENOENT") return 0; // aucun envoi pour l'instant
    throw err;
  }
  const limite = Date.now() - DELAI_ORPHELINE;
  let supprimees = 0;
  for (const nom of noms) {
    if (!NOM_PHOTO.test(nom)) continue;
    const fichier = path.join(CARS_DIR, nom);
    const { mtimeMs } = await fs.stat(fichier);
    if (mtimeMs > limite) continue;
    if (await Car.exists({ images: `/uploads/cars/${nom}` })) continue;
    await fs.rm(fichier, { force: true });
    supprimees++;
  }
  return supprimees;
}

// Liste le dossier rentcar/cars avec l'API Admin (authentification Basic clé:secret).
async function orphelinesCloudinary() {
  const limite = Date.now() - DELAI_ORPHELINE;
  const auth = Buffer.from(`${CLOUDINARY.apiKey}:${CLOUDINARY.apiSecret}`).toString("base64");
  let supprimees = 0;
  let curseur = "";
  do {
    const query = new URLSearchParams({ prefix: `${DOSSIER_CLOUD}/`, max_results: "500" });
    if (curseur) query.set("next_cursor", curseur);
    const res = await fetch(`${API_CLOUD}/resources/image/upload?${query}`, {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(DELAI_RESEAU),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Cloudinary ${res.status} : ${data.error?.message || "réponse invalide"}`);

    for (const { public_id: publicId, created_at: creee } of data.resources || []) {
      if (!/^rentcar\/cars\/[a-f0-9]{32}$/.test(publicId) || Date.parse(creee) > limite) continue;
      // L'URL enregistrée contient un numéro de version : on cherche l'identifiant dedans.
      if (await photoCloudUtilisee(publicId)) continue;
      await supprimerCloudinary(publicId);
      supprimees++;
    }
    curseur = data.next_cursor || "";
  } while (curseur);
  return supprimees;
}
