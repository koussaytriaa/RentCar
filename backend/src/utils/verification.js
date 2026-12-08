import crypto from "node:crypto";
import os from "node:os";

// Vérification des reçus par QR code.
// Le QR du reçu contient un lien vers l'API : /api/recus/verifier/<numéro>?c=<signature>.
// La signature (HMAC avec JWT_SECRET) prouve que le lien a été fabriqué par le serveur :
// le numéro seul se devine (date + fin de l'identifiant), la signature non.

const signer = (numero) =>
  crypto.createHmac("sha256", process.env.JWT_SECRET).update(`recu:${numero}`).digest("base64url").slice(0, 16);

export function signatureValide(numero, signature) {
  if (typeof numero !== "string" || typeof signature !== "string") return false;
  const attendue = Buffer.from(signer(numero));
  const recue = Buffer.from(signature);
  return attendue.length === recue.length && crypto.timingSafeEqual(attendue, recue);
}

// Adresse IPv4 de ce PC sur le réseau local (Wi-Fi ou Ethernet) : un téléphone sur le même
// réseau peut l'ouvrir, contrairement à « localhost » qui désigne le téléphone lui-même.
// Les cartes virtuelles (WSL, Hyper-V, VirtualBox, VMware, VPN) sont ignorées.
function adresseReseauLocal() {
  const virtuelle = /vethernet|virtual|vmware|vbox|hyper-v|wsl|loopback|tailscale|zerotier|vpn/i;
  const candidates = Object.entries(os.networkInterfaces())
    .filter(([nom]) => !virtuelle.test(nom))
    .flatMap(([nom, adresses]) => (adresses || []).map((a) => ({ nom, ...a })))
    .filter((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."));
  const preferee = candidates.find((a) => /wi-?fi|wlan|ethernet|eth|en\d/i.test(a.nom)) || candidates[0];
  return preferee?.address;
}

// Base des liens mis dans les QR codes. PUBLIC_API_URL (ex. http://192.168.1.20:5000) l'emporte ;
// sinon l'adresse du PC sur le réseau local, sinon localhost.
export function baseVerification() {
  if (process.env.PUBLIC_API_URL) return process.env.PUBLIC_API_URL.replace(/\/+$/, "");
  const port = process.env.PORT || 5000;
  return `http://${adresseReseauLocal() || "localhost"}:${port}`;
}

export const lienVerification = (numero) =>
  `${baseVerification()}/api/recus/verifier/${encodeURIComponent(numero)}?c=${signer(numero)}`;
