// Test de bout en bout de l'API (sans bibliothèque de test : fetch + assertions simples).
// À lancer UNIQUEMENT sur une base remplie par le seed : le test crée, modifie et supprime des données.
//
//   1. MONGO_URI=.../rentcarDB_test npm run seed
//   2. démarrer l'API sur cette base
//   3. API_URL=http://localhost:5055/api npm run test:api
import "dotenv/config"; // JWT_SECRET : le même que l'API, pour fabriquer le lien du QR code
import { identiconPng } from "./avatar.js";
import { lienVerification } from "../src/utils/verification.js";

const API = process.env.API_URL || "http://localhost:5000/api";
const ORIGINE = API.replace(/\/api\/?$/, "");
let reussis = 0;
let rates = 0;

function verifier(condition, libelle, detail = "") {
  if (condition) {
    reussis++;
    console.log(`  ✓ ${libelle}`);
  } else {
    rates++;
    console.log(`  ✗ ${libelle} ${detail}`);
  }
}

// Appel JSON (ou FormData) → { status, data, headers, buffer? }
async function api(chemin, { token, method = "GET", body, brut = false } = {}) {
  const formulaire = body instanceof FormData;
  const res = await fetch(API + chemin, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && !formulaire && { "Content-Type": "application/json" }),
    },
    body: body ? (formulaire ? body : JSON.stringify(body)) : undefined,
  });
  if (brut) return { status: res.status, headers: res.headers, buffer: Buffer.from(await res.arrayBuffer()) };
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

const connexion = async (email, password) => (await api("/auth/login", { method: "POST", body: { email, password } })).data;
const image = (nom, champ) => {
  const fd = new FormData();
  fd.append(champ, new Blob([identiconPng(nom)], { type: "image/png" }), "image.png");
  return fd;
};
const ymd = (decalage) => new Date(Date.now() + decalage * 86400000).toISOString().slice(0, 10);

async function main() {
  console.log(`API testée : ${API}\n`);

  console.log("Connexion");
  const admin = await connexion("admin@rentcar.test", "Admin123!");
  const atlas = await connexion("atlas@rentcar.test", "Agence123!");
  const yasmine = await connexion("yasmine@rentcar.test", "Client123!");
  const karim = await connexion("karim@rentcar.test", "Client123!");
  const sami = await connexion("sami@rentcar.test", "Client123!");
  verifier(admin.token && atlas.token && yasmine.token && karim.token && sami.token, "les comptes de démonstration se connectent");
  verifier(yasmine.user.profileComplete === true && sami.user.profileComplete === false, "profileComplete renvoyé à la connexion");
  verifier(!("cin" in yasmine.user), "le CIN n'est pas dans la réponse de connexion");

  console.log("\nProfil");
  let r = await api("/users/me", { token: yasmine.token });
  verifier(r.status === 200 && r.data.user.cin === "00000301", "GET /users/me renvoie le CIN en clair au titulaire");
  r = await api("/users/me");
  verifier(r.status === 401, "GET /users/me sans token → 401");
  r = await api("/users/me", { token: sami.token, method: "PUT", body: { cin: "12AB" } });
  verifier(r.status === 400 && /8 chiffres/.test(r.data.message), "CIN mal formé → 400 en français", r.data.message);
  r = await api("/users/me", { token: sami.token, method: "PUT", body: { cin: "00000301" } });
  verifier(r.status === 409, "CIN déjà utilisé → 409");
  r = await api("/users/me", { token: sami.token, method: "PUT", body: { cin: "09876543", adresse: "Rue de Marseille, Tunis", role: "admin", verified: true } });
  verifier(r.status === 200 && r.data.user.role === "client" && r.data.user.verified === false, "PUT /users/me ignore role et verified (liste blanche)");
  verifier(r.data.user.profileComplete === false, "CIN sans photo → profil toujours incomplet");

  console.log("\nRéservation bloquée tant que le profil est incomplet");
  const { data: catalogue } = await api("/cars?tri=prix_asc");
  verifier(catalogue.cars.length > 0 && catalogue.cars[0].prixParJour <= catalogue.cars.at(-1).prixParJour, "catalogue trié par prix croissant");
  const voiture = catalogue.cars.at(-1);
  r = await api("/bookings", { token: sami.token, method: "POST", body: { car: voiture._id, dateDebut: ymd(200), dateFin: ymd(203) } });
  verifier(r.status === 403 && r.data.code === "PROFIL_INCOMPLET", "client incomplet → 403 PROFIL_INCOMPLET", JSON.stringify(r.data));

  r = await api("/users/me/photo", { token: sami.token, method: "POST", body: image("sami", "photo") });
  verifier(r.status === 200 && /^\/uploads\/avatars\/[a-f0-9]{32}\.png$/.test(r.data.user.photo), "envoi de la photo de profil");
  verifier(r.data.user.profileComplete === true, "photo + CIN → profil complet");
  const photo = await fetch(ORIGINE + r.data.user.photo);
  verifier(photo.status === 200 && photo.headers.get("content-type") === "image/png", "la photo est servie sur /uploads/avatars");
  const faux = new FormData();
  faux.append("photo", new Blob(["<script>alert(1)</script>"], { type: "image/png" }), "x.png");
  r = await api("/users/me/photo", { token: sami.token, method: "POST", body: faux });
  verifier(r.status === 400, "un faux PNG (contenu texte) est refusé");

  console.log("\nPièce d'identité (dossier privé)");
  r = await api("/users/me/piece", { token: sami.token, method: "POST", body: image("cin-sami", "piece") });
  verifier(r.status === 200 && r.data.user.aPieceIdentite === true && !("pieceIdentite" in r.data.user), "envoi de la pièce (nom du fichier jamais renvoyé)");
  const samiId = r.data.user.id;
  let f = await api(`/users/${samiId}/piece`, { token: sami.token, brut: true });
  verifier(f.status === 200 && f.headers.get("cache-control")?.includes("no-store"), "le titulaire lit sa pièce (no-store)");
  f = await api(`/users/${samiId}/piece`, { token: karim.token, brut: true });
  verifier(f.status === 404, "un autre client ne peut pas la lire → 404");
  f = await api(`/users/${samiId}/piece`, { token: admin.token, brut: true });
  verifier(f.status === 200, "l'admin peut la lire");
  f = await fetch(`${ORIGINE}/private-uploads/pieces/x.png`);
  verifier(f.status === 404, "le dossier privé n'est pas servi en statique");

  console.log("\nMot de passe");
  r = await api("/users/me/password", { token: sami.token, method: "PUT", body: { currentPassword: "faux", newPassword: "Nouveau123!" } });
  verifier(r.status === 400 && /actuel incorrect/.test(r.data.message), "mot de passe actuel faux → 400");
  r = await api("/users/me/password", { token: sami.token, method: "PUT", body: { currentPassword: "Client123!", newPassword: "Nouveau123!" } });
  verifier(r.status === 200, "changement du mot de passe");
  verifier(Boolean((await connexion("sami@rentcar.test", "Nouveau123!")).token), "connexion avec le nouveau mot de passe");
  await api("/users/me/password", { token: sami.token, method: "PUT", body: { currentPassword: "Nouveau123!", newPassword: "Client123!" } });

  console.log("\nRéservation, notifications, confirmation et reçu");
  const avant = (await api("/notifications/count", { token: atlas.token })).data.nonLues;
  const voitureAtlas = catalogue.cars.find((c) => c.owner.nom === "Atlas Location");
  r = await api("/bookings", { token: sami.token, method: "POST", body: { car: voitureAtlas._id, dateDebut: ymd(300), dateFin: ymd(303) } });
  verifier(r.status === 201 && r.data.booking.statut === "en_attente", "profil complet → réservation créée");
  const resa = r.data.booking;
  verifier((await api("/notifications/count", { token: atlas.token })).data.nonLues === avant + 1, "l'agence reçoit une notification");
  r = await api("/notifications?lu=false", { token: sami.token });
  verifier(r.data.notifications.some((n) => n.titre === "Demande de réservation envoyée"), "le client reçoit une confirmation in-app");

  r = await api(`/bookings/agence?q=Sami`, { token: atlas.token });
  const vue = r.data.bookings.find((b) => b._id === resa._id);
  verifier(vue && vue.client.cin === "09****43", "l'agence voit le CIN masqué (09****43)", vue?.client?.cin);
  r = await api(`/bookings/${resa._id}/receipt`, { token: sami.token });
  verifier(r.status === 400, "pas de reçu tant que la réservation n'est pas confirmée");
  r = await api(`/bookings/${resa._id}/statut`, { token: atlas.token, method: "PATCH", body: { statut: "confirmee" } });
  verifier(r.status === 200 && /^RC-\d{8}-[A-F0-9]{6}$/.test(r.data.booking.numeroRecu), "confirmation → numéro de reçu", r.data.booking?.numeroRecu);
  r = await api(`/bookings/${resa._id}`, { token: sami.token });
  verifier(r.status === 200 && r.data.booking.historique.length === 2 && r.data.booking.client.cin === "09876543", "détail : chronologie + CIN en clair pour le titulaire");
  r = await api(`/bookings/${resa._id}`, { token: karim.token });
  verifier(r.status === 404, "la réservation d'un autre client → 404");
  f = await api(`/bookings/${resa._id}/receipt`, { token: sami.token, brut: true });
  verifier(f.status === 200 && f.buffer.subarray(0, 4).toString() === "%PDF", "reçu PDF téléchargé par le client");
  f = await api(`/bookings/${resa._id}/receipt`, { token: atlas.token, brut: true });
  verifier(f.status === 200, "reçu PDF téléchargé par l'agence");
  // Le site demande le fichier en JSON (base64) pour échapper aux gestionnaires de téléchargement.
  const enJson = await fetch(`${API}/bookings/${resa._id}/receipt`, {
    headers: { Authorization: `Bearer ${sami.token}`, Accept: "application/json" },
  }).then((x) => x.json());
  verifier(
    enJson.type === "application/pdf" && /^recu-RC-/.test(enJson.nom) && Buffer.from(enJson.contenu, "base64").subarray(0, 4).toString() === "%PDF",
    "reçu en JSON (base64) pour le site"
  );
  f = await api(`/bookings/${resa._id}/receipt`, { token: karim.token, brut: true });
  verifier(f.status === 404, "reçu d'un autre client → 404");

  // QR code du reçu : lien signé vers une page publique de vérification.
  const numero = (await api(`/bookings/${resa._id}`, { token: sami.token })).data.booking.numeroRecu;
  const lien = new URL(lienVerification(numero));
  const page = async (chemin) => {
    const x = await fetch(ORIGINE + chemin);
    return { status: x.status, titre: (await x.text()).match(/<h1>(.*?)<\/h1>/)?.[1] };
  };
  let v = await page(lien.pathname + lien.search);
  verifier(v.status === 200 && v.titre === "Reçu authentique", "QR du reçu : lien signé → « Reçu authentique »", `${v.status} ${v.titre}`);
  v = await page(`${lien.pathname}?c=AAAAAAAAAAAAAAAA`);
  verifier(v.status === 404 && v.titre === "Reçu non reconnu", "QR falsifié (mauvaise signature) → « Reçu non reconnu »");
  v = await page(`/api/recus/verifier/RC-20260101-ABCDEF${lien.search}`);
  verifier(v.status === 404 && v.titre === "Reçu non reconnu", "autre numéro avec la même signature → « Reçu non reconnu »");

  console.log("\nDemande de correction par l'agence");
  r = await api(`/bookings/${resa._id}/correction`, { token: atlas.token, method: "POST", body: { message: "Permis de conduire illisible." } });
  verifier(r.status === 200 && r.data.correction.auteur.role === "agence", "l'agence demande une correction à son client");
  const sahel = await connexion("sahel@rentcar.test", "Agence123!");
  r = await api(`/bookings/${resa._id}/correction`, { token: sahel.token, method: "POST", body: { message: "Message de test" } });
  verifier(r.status === 404, "une autre agence → 404 (pas son client)");
  r = await api(`/bookings/${resa._id}/correction`, { token: sami.token, method: "POST", body: { message: "Message de test" } });
  verifier(r.status === 403, "un client ne peut pas l'utiliser → 403");
  r = await api("/users/me", { token: sami.token });
  verifier(r.data.user.correction?.auteur?.nom === "Atlas Location" && !("id" in r.data.user.correction.auteur), "le client voit qui demande (sans identifiant)");
  r = await api(`/bookings/${resa._id}`, { token: atlas.token });
  verifier(/illisible/.test(r.data.booking.client.correction?.message), "l'agence voit sa demande sur la réservation");
  r = await api("/users/me/correction-faite", { token: sami.token, method: "POST" });
  verifier(r.status === 400 && /rien modifié/.test(r.data.message), "« c'est corrigé » refusé tant que rien n'a changé", r.data.message);
  await api("/users/me", { token: sami.token, method: "PUT", body: { telephone: "+216 00 000 399" } });
  r = await api("/users/me", { token: sami.token });
  verifier(r.data.user.correction?.changements?.includes("Téléphone"), "la modification est notée sur la demande");
  const avantAtlas = (await api("/notifications/count", { token: atlas.token })).data.nonLues;
  r = await api("/users/me/correction-faite", { token: sami.token, method: "POST" });
  verifier(r.status === 200 && r.data.user.correction?.statut === "a_verifier", "le client indique avoir corrigé → « à vérifier » (pas effacée)");
  r = await api("/notifications?lu=false", { token: atlas.token });
  verifier(r.data.notifications.some((n) => n.titre === "Correction à vérifier" && n.lien === `/agence/reservations/${resa._id}`), "l'agence est prévenue, lien vers la réservation");
  verifier((await api("/notifications/count", { token: atlas.token })).data.nonLues === avantAtlas + 1, "une seule notification pour l'agence");
  f = await api(`/users/${samiId}/piece`, { token: atlas.token, brut: true });
  verifier(f.status === 200, "l'agence peut voir la pièce d'identité pendant SA demande");
  f = await api(`/users/${samiId}/piece`, { token: sahel.token, brut: true });
  verifier(f.status === 404, "une autre agence ne peut pas la voir → 404");
  r = await api(`/bookings/${resa._id}/correction/valider`, { token: sahel.token, method: "POST" });
  verifier(r.status === 404, "une autre agence ne peut pas valider → 404");
  r = await api(`/bookings/${resa._id}/correction/redemander`, { token: atlas.token, method: "POST", body: { message: "Toujours illisible, merci de renvoyer le permis." } });
  verifier(r.status === 200 && r.data.correction.statut === "demandee" && r.data.correction.relances === 1, "l'agence redemande → retour « demandée »");
  r = await api(`/bookings/${resa._id}/correction/valider`, { token: atlas.token, method: "POST" });
  verifier(r.status === 400, "rien à valider tant que le client n'a pas recorrigé → 400");
  await api("/users/me/piece", { token: sami.token, method: "POST", body: image("cin-sami-2", "piece") });
  await api("/users/me/correction-faite", { token: sami.token, method: "POST" });
  r = await api(`/bookings/${resa._id}/correction/valider`, { token: atlas.token, method: "POST" });
  verifier(r.status === 200, "l'agence valide la correction");
  r = await api("/users/me", { token: sami.token });
  verifier(r.data.user.correction === null, "demande close après validation");
  f = await api(`/users/${samiId}/piece`, { token: atlas.token, brut: true });
  verifier(f.status === 404, "plus d'accès à la pièce une fois la demande close");
  r = await api("/notifications?lu=false", { token: sami.token });
  verifier(r.data.notifications.some((n) => n.titre === "Correction validée"), "le client est prévenu de la validation");

  console.log("\nHistorique client (PDF)");
  f = await api(`/admin/users/${samiId}/historique`, { token: admin.token, brut: true });
  verifier(f.status === 200 && f.buffer.subarray(0, 4).toString() === "%PDF", "admin : historique complet en PDF");
  f = await api(`/admin/users/${atlas.user.id}/historique`, { token: admin.token, brut: true });
  verifier(f.status === 200 && f.buffer.subarray(0, 4).toString() === "%PDF", "admin : historique d'une agence en PDF");
  f = await api(`/admin/users/${admin.user.id}/historique`, { token: admin.token, brut: true });
  verifier(f.status === 400, "admin : pas d'historique pour un administrateur → 400");
  f = await api(`/admin/users/${samiId}/historique`, { token: atlas.token, brut: true });
  verifier(f.status === 403, "route admin interdite à une agence → 403");
  f = await api(`/bookings/${resa._id}/historique-client`, { token: atlas.token, brut: true });
  verifier(f.status === 200 && f.buffer.subarray(0, 4).toString() === "%PDF", "agence : historique de son client en PDF");
  f = await api(`/bookings/${resa._id}/historique-client`, { token: sahel.token, brut: true });
  verifier(f.status === 404, "autre agence → 404 (pas son client)");
  f = await api(`/bookings/${resa._id}/historique-client`, { token: sami.token, brut: true });
  verifier(f.status === 403, "client → 403");
  r = await api("/admin/activity?action=compte&limit=5", { token: admin.token });
  verifier(r.data.logs?.some((l) => /historique de son client Sami/.test(l.description)), "téléchargement inscrit au journal", JSON.stringify(r.data).slice(0, 200));

  console.log("\nExports");
  f = await api("/bookings/export?format=csv", { token: atlas.token, brut: true });
  verifier(f.status === 200 && f.buffer.toString("utf8").startsWith("﻿N° reçu;"), "export CSV agence (BOM + ;)");
  f = await api("/bookings/export?format=pdf&statut=confirmee", { token: admin.token, brut: true });
  verifier(f.status === 200 && f.buffer.subarray(0, 4).toString() === "%PDF", "export PDF admin");
  f = await api("/bookings/export?format=csv", { token: yasmine.token, brut: true });
  verifier(f.status === 403, "export interdit au client → 403");

  console.log("\nPagination, recherche, tri");
  r = await api("/admin/bookings?limit=5&page=2&sort=-prixTotal", { token: admin.token });
  verifier(r.data.bookings.length === 5 && r.data.page === 2 && r.data.pages > 2, "page 2 de 5 éléments");
  verifier(r.data.bookings.every((b, i, t) => i === 0 || t[i - 1].prixTotal >= b.prixTotal), "tri décroissant par prix");
  r = await api("/admin/users?q=yasmine", { token: admin.token });
  verifier(r.data.total === 1 && r.data.users[0].cin === "00000301", "recherche d'utilisateur (l'admin voit le CIN)");
  r = await api("/admin/bookings?sort=password", { token: admin.token });
  verifier(r.status === 200, "un tri non autorisé est ignoré (liste blanche)");

  console.log("\nFavoris");
  r = await api("/favorites", { token: karim.token, method: "POST", body: { car: voiture._id } });
  verifier(r.status === 201, "ajout d'un favori");
  r = await api("/favorites", { token: karim.token, method: "POST", body: { car: voiture._id } });
  verifier(r.status === 201, "ajout en double sans erreur (idempotent)");
  r = await api("/favorites/ids", { token: karim.token });
  verifier(r.data.ids.includes(voiture._id), "liste des identifiants favoris");
  r = await api(`/favorites/${voiture._id}`, { token: karim.token, method: "DELETE" });
  verifier(r.status === 200 && !(await api("/favorites/ids", { token: karim.token })).data.ids.includes(voiture._id), "retrait du favori");
  r = await api("/favorites", { token: atlas.token });
  verifier(r.status === 403, "favoris interdits à une agence → 403");

  console.log("\nAnnulation, réclamation, réponse");
  r = await api(`/bookings/${resa._id}/annuler`, { token: sami.token, method: "PATCH" });
  verifier(r.status === 200 && r.data.booking.statut === "annulee", "le client annule sa location confirmée à venir");
  r = await api("/complaints", { token: sami.token, method: "POST", body: { booking: resa._id, message: "Test de réclamation automatique." } });
  verifier(r.status === 201, "réclamation créée");
  r = await api(`/complaints/${r.data.complaint._id}`, { token: admin.token, method: "PATCH", body: { statut: "resolue", reponse: "Réponse de test." } });
  verifier(r.status === 200, "l'admin répond");
  r = await api("/notifications", { token: sami.token });
  verifier(r.data.notifications.some((n) => n.titre === "Réclamation résolue"), "le client est notifié de la réponse");
  r = await api("/notifications/tout-lu", { token: sami.token, method: "PATCH" });
  verifier(r.status === 200 && (await api("/notifications/count", { token: sami.token })).data.nonLues === 0, "tout marquer comme lu");

  console.log("\nTableaux de bord");
  r = await api("/dashboard/client", { token: yasmine.token });
  verifier(r.status === 200 && r.data.stats.totalDepense > 0 && Array.isArray(r.data.stats.recentes), "accueil client");
  r = await api("/dashboard/agence", { token: atlas.token });
  verifier(r.status === 200 && r.data.stats.serie.length === 6, "accueil agence (6 mois)");
  r = await api("/dashboard/agence/revenus", { token: atlas.token });
  verifier(r.status === 200 && r.data.serie.length === 12 && r.data.parVoiture.length > 0, "revenus agence (12 mois + par voiture)");
  r = await api("/bookings/agence/calendrier", { token: atlas.token });
  verifier(r.status === 200 && r.data.cars.length > 0, "calendrier agence");
  r = await api("/admin/stats", { token: admin.token });
  verifier(r.status === 200 && r.data.stats.serie[0].inscriptions !== undefined, "statistiques admin (avec inscriptions)");
  r = await api("/dashboard/agence", { token: yasmine.token });
  verifier(r.status === 403, "accueil agence interdit au client → 403");

  console.log("\nAdmin : vérification, suppression, journal");
  r = await api(`/users/${samiId}/verify`, { token: admin.token, method: "PUT", body: { verified: true } });
  verifier(r.status === 200 && r.data.user.verified === true, "badge « vérifié » posé par l'admin");
  r = await api(`/users/${samiId}/verify`, { token: karim.token, method: "PUT", body: { verified: true } });
  verifier(r.status === 403, "un client ne peut pas vérifier → 403");
  r = await api(`/users/${samiId}/correction`, { token: admin.token, method: "POST", body: { message: "Photo de la pièce illisible." } });
  verifier(r.status === 200, "l'admin demande une correction");
  r = await api(`/users/${samiId}/correction`, { token: admin.token, method: "POST", body: { message: "ok" } });
  verifier(r.status === 400, "message de correction trop court → 400");
  r = await api(`/users/${samiId}/correction`, { token: karim.token, method: "POST", body: { message: "Message de test" } });
  verifier(r.status === 403, "un client ne peut pas demander de correction → 403");
  await api(`/users/${samiId}/verify`, { token: admin.token, method: "PUT", body: { verified: false } });
  r = await api("/notifications?lu=false", { token: sami.token });
  verifier(r.data.notifications.some((n) => n.titre === "Votre profil doit être corrigé" && /illisible/.test(n.message)), "l'utilisateur reçoit la demande de correction");
  verifier(r.data.notifications.some((n) => n.titre === "Vérification retirée"), "l'utilisateur est prévenu du retrait du badge");
  r = await api("/users/me", { token: sami.token });
  verifier(/illisible/.test(r.data.user.correction?.message), "la demande reste sur le profil (bannière)");
  r = await api("/admin/users?etat=correction", { token: admin.token });
  verifier(r.data.users.some((u) => u._id === samiId), "filtre admin « Correction en cours »");
  r = await api("/users/me/correction-faite", { token: sami.token, method: "POST" });
  verifier(r.status === 400, "rien modifié → 400");
  await api("/users/me", { token: sami.token, method: "PUT", body: { adresse: "Avenue de France, Tunis" } });
  r = await api("/users/me/correction-faite", { token: sami.token, method: "POST" });
  verifier(r.status === 200 && r.data.user.correction?.statut === "a_verifier", "l'utilisateur indique avoir corrigé → à vérifier");
  r = await api("/users/me/correction-faite", { token: sami.token, method: "POST" });
  verifier(r.status === 400, "déjà en vérification → 400");
  r = await api("/notifications?lu=false", { token: admin.token });
  verifier(r.data.notifications.some((n) => n.titre === "Correction à vérifier"), "l'admin est prévenu de la correction");
  r = await api(`/users/${samiId}/correction/valider`, { token: admin.token, method: "POST" });
  verifier(r.status === 200, "l'admin valide la correction");
  await api(`/users/${samiId}/verify`, { token: admin.token, method: "PUT", body: { verified: true } });
  const inscrit = await api("/auth/signup", { method: "POST", body: { nom: "Compte Jetable", email: `jetable${Date.now()}@rentcar.test`, password: "Jetable123!" } });
  r = await api(`/admin/users/${inscrit.data.user.id}`, { token: admin.token, method: "DELETE" });
  verifier(r.status === 200, "suppression d'un compte sans location en cours");
  r = await api(`/admin/users/${admin.user.id}`, { token: admin.token, method: "DELETE" });
  verifier(r.status === 403, "un compte admin ne peut pas être supprimé");
  r = await api("/admin/activity?action=reservation&limit=5", { token: admin.token });
  verifier(r.status === 200 && r.data.logs.every((l) => l.action.startsWith("reservation.")), "journal filtré par type d'action");
  r = await api("/admin/activity?q=Compte Jetable", { token: admin.token });
  verifier(r.data.logs.some((l) => l.action === "compte.supprime" || l.action === "compte.inscription"), "l'inscription et la suppression sont journalisées");

  console.log(`\n${reussis} vérifications réussies, ${rates} échec(s).`);
  process.exitCode = rates ? 1 : 0;
}

main().catch((err) => {
  console.error("Test interrompu :", err.message);
  process.exitCode = 1;
});
