// Génère un avatar PNG « identicon » (grille 5×5 symétrique, couleur tirée du nom),
// comme les avatars par défaut de GitHub. Utilisé seulement par le seed : aucune
// photo de vraie personne, aucune dépendance (zlib et crypto sont fournis par Node).
import zlib from "node:zlib";
import crypto from "node:crypto";

// Table CRC32 du format PNG.
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// Teinte HSL → RVB (s et l entre 0 et 1).
function hsl(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

export function identiconPng(texte, taille = 200) {
  const h = crypto.createHash("md5").update(texte).digest();
  const teinte = (h[0] / 255) * 360;
  const couleur = hsl(teinte, 0.55, 0.5);
  const fond = hsl(teinte, 0.35, 0.93);

  // Grille 5×5 : les colonnes 0-1 sont recopiées en miroir sur 3-4.
  const grille = Array.from({ length: 5 }, (_, y) =>
    Array.from({ length: 5 }, (_, x) => h[1 + y * 3 + (x < 3 ? x : 4 - x)] % 2 === 0)
  );

  const marge = Math.round(taille * 0.12);
  const case_ = (taille - 2 * marge) / 5;
  const lignes = [];
  for (let y = 0; y < taille; y++) {
    const ligne = Buffer.alloc(1 + taille * 3); // octet de filtre 0 + pixels RVB
    for (let x = 0; x < taille; x++) {
      const gx = Math.floor((x - marge) / case_);
      const gy = Math.floor((y - marge) / case_);
      const plein = gx >= 0 && gx < 5 && gy >= 0 && gy < 5 && grille[gy][gx];
      (plein ? couleur : fond).forEach((v, i) => (ligne[1 + x * 3 + i] = v));
    }
    lignes.push(ligne);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(taille, 0);
  ihdr.writeUInt32BE(taille, 4);
  ihdr[8] = 8; // 8 bits par canal
  ihdr[9] = 2; // RVB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(Buffer.concat(lignes))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
