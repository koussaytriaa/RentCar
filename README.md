# RentCar

Plateforme de location de voitures entre agences tunisiennes et clients (stack MERN : MongoDB, Express, React, Node). Projet universitaire LI3, TP1 à TP4.

- **Visiteur** : parcourt le catalogue, filtre par ville, dates, carburant, boîte et prix.
- **Client** : réserve des dates, annule avant le départ, envoie une réclamation.
- **Agence** : publie ses voitures avec ses propres photos (validées par l'administrateur avant la mise en ligne), confirme ou refuse les demandes.
- **Administrateur** : modère et supprime les voitures, suspend ou réactive les comptes clients et agences, répond aux réclamations, suit le chiffre d'affaires.

## Prérequis

- Node.js 20 ou plus récent
- MongoDB en local (service Windows démarré), à l'adresse `mongodb://127.0.0.1:27017`

## Installation

```bash
cd backend
npm install
copy .env.example .env      # puis remplacez JWT_SECRET par une longue chaîne aléatoire

cd ../frontend
npm install
copy .env.example .env
```

### backend/.env

| Variable | Exemple | Rôle |
|---|---|---|
| `PORT` | `5000` | Port de l'API |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/rentcarDB` | Base MongoDB |
| `CLIENT_URL` | `http://localhost:5173` | Seule origine autorisée par CORS |
| `JWT_SECRET` | 32 caractères aléatoires minimum | Signature des tokens |
| `JWT_EXPIRES_IN` | `7d` | Durée de validité d'un token |
| `ALLOW_ADMIN_SIGNUP` | `false` | `true` autorise l'inscription d'un compte administrateur |
| `CLOUDINARY_URL` | vide | Facultatif. `cloudinary://<api_key>:<api_secret>@<cloud_name>` : photos stockées sur Cloudinary au lieu du dossier local `uploads/` |
| `UPLOADS_DIR` | *(facultatif)* | Dossier des photos envoyées ; `backend/uploads` par défaut |

Générer un secret : `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

### frontend/.env

| Variable | Exemple |
|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` |

## Données de démonstration

```bash
cd backend
npm run seed
```

Le script **vide** les collections users, cars, bookings, complaints et reviews de `rentcarDB`, puis crée 5 comptes, 14 voitures (12 approuvées, 1 en attente, 1 refusée), 10 réservations datées par rapport au jour du lancement, 2 réclamations et 3 avis. Il refuse de tourner si `NODE_ENV=production`.

## Lancement

Deux terminaux :

```bash
cd backend && npm run dev      # API sur http://localhost:5000
cd frontend && npm run dev     # site sur http://localhost:5173
```

Autres scripts : `npm start` (API sans rechargement), `npm run build` et `npm run lint` (frontend).

## Comptes de test

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `admin@rentcar.test` | `Admin123!` |
| Agence (Atlas Location) | `atlas@rentcar.test` | `Agence123!` |
| Agence (Sahel Drive) | `sahel@rentcar.test` | `Agence123!` |
| Client | `yasmine@rentcar.test` | `Client123!` |
| Client | `karim@rentcar.test` | `Client123!` |

En développement, la page de connexion propose aussi ces comptes (« Comptes de démonstration »). Les numéros de téléphone du jeu de données (+216 00 …) sont fictifs.

## API

Toutes les routes sont préfixées par `/api`. Réponses enveloppées (`{ car }`, `{ cars }`, `{ booking }`…), erreurs au format `{ message }` en français. Authentification : en-tête `Authorization: Bearer <token>`.

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| POST | `/auth/signup` | public (limité à 20 requêtes / 15 min) | Inscription client ou agence (téléphone obligatoire pour une agence) |
| POST | `/auth/login` | public (limité) | Connexion, renvoie `{ token, user }` |
| GET | `/cars` | public | Voitures approuvées, avec `avis: { moyenne, nombre }` ; filtres `ville`, `prixMax`, `carburant`, `boite`, `dateDebut`, `dateFin` (exclut les voitures déjà réservées sur la période) |
| GET | `/cars/options` | public | Carburants, boîtes, villes, nombre de voitures, prix min et max |
| GET | `/cars/:id` | public | Détail d'une voiture approuvée et ses dates déjà prises |
| GET | `/cars/mine` | agence | Voitures de l'agence connectée |
| POST | `/uploads/cars` | agence | Envoi de 1 à 6 photos (multipart, champ `photos`, JPEG/PNG/WebP, 5 Mo max chacune) ; renvoie `{ urls }` à mettre dans `images` |
| POST | `/cars` | agence | Ajout (statut `en_attente`) |
| PUT | `/cars/:id` | agence propriétaire | Modification, renvoie la voiture en validation |
| DELETE | `/cars/:id` | agence propriétaire | Suppression (refusée si des réservations sont en cours) |
| POST | `/bookings` | client | Réservation : dates futures, pas de chevauchement, `prixTotal = jours × prixParJour` |
| GET | `/bookings/mine` | client | Réservations du client |
| PATCH | `/bookings/:id/annuler` | client propriétaire | Annulation avant le départ |
| GET | `/bookings/agence` | agence | Demandes reçues par l'agence |
| PATCH | `/bookings/:id/statut` | agence propriétaire | `{ statut: "confirmee" \| "refusee" }` |
| POST | `/complaints` | client | Réclamation sur une de ses réservations |
| GET | `/complaints/mine` | client | Réclamations du client |
| GET | `/complaints` | admin | Toutes les réclamations (`?statut=ouverte\|resolue`) |
| PATCH | `/complaints/:id` | admin | `{ reponse?, statut? }` |
| GET | `/reviews/car/:carId` | public | Avis d'une voiture du catalogue (nom du client seulement), `{ reviews, moyenne, nombre }` |
| POST | `/reviews` | client | `{ booking, note (1 à 5), commentaire? }` sur sa propre location terminée, un seul avis par réservation |
| GET | `/reviews/mine` | client | Avis donnés par le client |
| GET | `/reviews` | admin | Tous les avis (auteur et voiture) |
| DELETE | `/reviews/:id` | auteur ou admin | Supprime l'avis (celui d'un autre client répond 404) |
| GET | `/admin/cars` | admin | Voitures, filtre `?statut=` |
| PATCH | `/admin/cars/:id/statut` | admin | `{ statut: "approuvee" \| "refusee" \| "en_attente" }` |
| DELETE | `/admin/cars/:id` | admin | Supprime la voiture (refusé si une location confirmée est en cours ou à venir ; les demandes en attente sont refusées) |
| GET | `/admin/stats` | admin | Comptes, voitures et réservations par statut, chiffre d'affaires, revenu des 6 derniers mois |
| GET | `/admin/users` | admin | Liste des comptes (sans mot de passe) |
| PATCH | `/admin/users/:id/suspension` | admin | `{ suspendu: true \| false }` : connexion refusée, voitures de l'agence hors catalogue (jamais un compte administrateur) |

Une ressource qui appartient à un autre utilisateur répond 404, comme une ressource inexistante.

## Structure

```
backend/
  server.js               démarrage (vérifie les variables d'environnement, connexion MongoDB)
  scripts/seed.js         données de démonstration
  postman/                collection et environnement Postman (tests des avis)
  uploads/cars/           photos envoyées par les agences (créé au premier envoi, ignoré par git)
  src/app.js              middlewares (helmet, cors, morgan, json, rate limit) et routes
  src/config/db.js
  src/models/             User, Car, Booking, Complaint, Review
  src/controllers/        logique de chaque route (try/catch dans chaque contrôleur)
  src/routes/
  src/middleware/         auth.js (protect, requireRole, adminOnly), error.js (notFound, errorHandler)
  src/utils/validate.js   validation des entrées, dates en jours calendaires UTC
  src/utils/uploads.js    enregistrement et nettoyage des photos envoyées (dossier local ou Cloudinary)
  src/utils/catalogue.js  filtre du catalogue public (approuvée, agence non suspendue)
frontend/src/
  lib/api.js              seul fichier qui appelle fetch et touche au localStorage
  AuthContext.js, ThemeContext.js
  hooks/                  useAuth, useFetch, useToggle
  components/ui/          Button, Input, Select, Badge, Card, Chips, Modal, Stars
  components/layout/      Header, Footer, AppLayout, AnimatedBackground, Logo
  components/forms/       LoginForm, SignupForm, CarForm, PhotoPicker, BookingForm, ComplaintForm, ReplyForm, ReviewForm
  components/             CarCard, FilterBar, StatCard, RevenueChart, ProtectedRoute, ReviewList,
                          Counters, Showroom, HowItWorks (sections de l'accueil)
  assets/vitrine/         voitures détourées (WebP transparent) des sections et des fonds
  pages/                  une page par route
```

## Notes techniques

- **Dates** : une location va du jour de départ (inclus) au jour de retour (non facturé). Les dates sont stockées à minuit UTC et affichées en UTC pour ne jamais décaler d'un jour.
- **Mongoose 9** : l'option `new: true` est dépréciée ; les mises à jour utilisent `returnDocument: "after"`.
- **Lint** : le gabarit Vite actuel fournit **oxlint** (`npm run lint`) à la place d'ESLint.
- **Animations** : GSAP + ScrollTrigger, toujours dans `useGSAP` (nettoyage automatique au démontage) et `gsap.matchMedia()` :
  - hero épinglé (la section suivante glisse par-dessus), zoom lent de la photo et titre ligne par ligne au chargement ;
  - vitrine : à partir de 1024 px, la section est épinglée et le défilement vertical fait glisser les voitures (pin + scrub sur le `translateX` de la rangée), avec barre de progression et parallaxe des photos ; sur téléphone, rangée qu'on fait glisser au doigt ;
  - compteurs qui comptent depuis 0, frise « Comment ça marche » qui se dessine au défilement, cartes du catalogue qui apparaissent par lots ;
  - en-tête transparent sur le hero, puis barre de verre (flou).
  
  Seuls `transform` et `opacity` sont animés. Avec « réduire les animations », rien n'est épinglé ni caché : la vitrine reste une rangée défilante, la frise est pleine et les chiffres sont affichés directement.
- **Photos des voitures** : l'agence les choisit sur son ordinateur ou son téléphone. Le navigateur les réduit (1 600 px, WebP) avant l'envoi ; le serveur vérifie le format réel du fichier (pas seulement son nom), lui donne un nom aléatoire et le sert en lecture seule sur `/uploads`. Une photo retirée d'une annonce ou d'une voiture supprimée est effacée du disque ; une photo envoyée mais jamais enregistrée l'est au bout de 24 h. Avec `CLOUDINARY_URL`, les photos vont sur Cloudinary (envois signés) ; sinon elles restent dans `backend/uploads`.
- **Thème** : sombre par défaut, thème clair avec le bouton soleil/lune (préférence enregistrée).

## Crédits

Images générées par IA avec Figma : photo d'accueil, fond du tableau de bord, photos des voitures du jeu de données et six voitures de design générique (sans logo), retouchées (tons automatiques) et détourées avec Adobe pour les sections de l'accueil et les pages de connexion. Les voitures et les lieux sont fictifs.
