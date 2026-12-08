# RentCar

Plateforme de location de voitures entre agences tunisiennes et clients (stack MERN : MongoDB, Express, React, Node). Projet universitaire LI3, TP1 à TP4.

Chaque rôle a son propre espace, avec une barre latérale, des chiffres clés, des tableaux paginés et des notifications :

- **Visiteur** : parcourt le catalogue et filtre par ville, dates (disponibilité), carburant, boîte, places et prix, avec un tri par prix, année ou note.
- **Client** : accueil avec son prochain départ, réservations (filtres, détail avec chronologie, reçu PDF), favoris, avis, réclamations. Il doit compléter son profil (photo + CIN) avant de réserver.
- **Agence** : accueil avec la file des demandes à traiter et deux graphiques mensuels, gestion des voitures (validées par l'administrateur avant la mise en ligne), réservations reçues (accepter / refuser, export CSV et PDF), calendrier par voiture, revenus par mois et par voiture, avis reçus. Pour ses clients : demande de correction du profil et historique PDF (limité à ses propres réservations).
- **Administrateur** : file de modération (voitures à valider, réclamations ouvertes, profils à vérifier), graphiques par mois, utilisateurs (vérifier, demander une correction, historique PDF d'un client ou d'une agence, suspendre, supprimer), voitures, réservations (export), réclamations, avis, journal d'activité.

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
| `CLOUDINARY_URL` | vide | Facultatif. `cloudinary://<api_key>:<api_secret>@<cloud_name>` : photos des voitures sur Cloudinary au lieu du dossier local |
| `UPLOADS_DIR` | *(facultatif)* | Photos publiques (voitures, avatars) ; `backend/uploads` par défaut |
| `PRIVATE_UPLOADS_DIR` | *(facultatif)* | Pièces d'identité, **jamais servies publiquement** ; `backend/private-uploads` par défaut |
| `PUBLIC_API_URL` | *(facultatif)* `http://192.168.1.20:5000` | Adresse de l'API mise dans le QR code des reçus. Par défaut : l'adresse du PC sur le réseau local (Wi-Fi), pour qu'un téléphone sur le même réseau puisse l'ouvrir |

Générer un secret : `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Les fichiers `.env`, `node_modules`, `uploads/` et `private-uploads/` sont ignorés par git.

### frontend/.env

| Variable | Exemple |
|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` |

## Données de démonstration

```bash
cd backend
npm run seed                 # base vide ou ne contenant que des comptes @rentcar.test
npm run seed -- --force      # vider quand même une base qui contient d'autres comptes
```

Le script **vide** les collections de la base indiquée par `MONGO_URI`, puis crée 13 comptes (1 administrateur, 3 agences, 9 clients dont un au profil incomplet et un suspendu), 17 voitures, environ 280 réservations réparties sur 11 mois (les graphiques ont donc de vraies données), 130 avis, des réclamations, favoris, notifications et un journal d'activité. Pour protéger de vraies données, il refuse de tourner si la base contient un compte qui n'est pas en `@rentcar.test` (sauf avec `--force`) ou si `NODE_ENV=production`.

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
| Agence (Atlas Location, vérifiée) | `atlas@rentcar.test` | `Agence123!` |
| Agence (Sahel Drive) | `sahel@rentcar.test` | `Agence123!` |
| Agence (Cap Bon Cars, à vérifier) | `capbon@rentcar.test` | `Agence123!` |
| Client | `yasmine@rentcar.test` | `Client123!` |
| Client | `karim@rentcar.test` | `Client123!` |
| Client au profil incomplet (ne peut pas réserver) | `sami@rentcar.test` | `Client123!` |

Les numéros de téléphone (+216 00 …) et de CIN (000003xx) du jeu de données sont fictifs.

## Tests

`backend/scripts/smoke-test.js` vérifie 106 comportements de l'API de bout en bout (droits de chaque rôle, profil obligatoire avant réservation, CIN masqué pour l'agence, reçu PDF et son QR code de vérification, exports, notifications, journal…). À lancer **sur une base de test**, jamais sur la vraie :

```bash
# terminal 1 : une API sur une base de test
set MONGO_URI=mongodb://127.0.0.1:27017/rentcarDB_test&& set PORT=5055&& npm run dev
# terminal 2
set MONGO_URI=mongodb://127.0.0.1:27017/rentcarDB_test&& npm run seed -- --force
set API_URL=http://localhost:5055/api&& npm run test:api
```

Une collection Postman est aussi fournie dans `backend/postman/`.

## API

Toutes les routes sont préfixées par `/api`. Réponses enveloppées (`{ car }`, `{ cars }`, `{ booking }`…), erreurs au format `{ message }` en français. Authentification : en-tête `Authorization: Bearer <token>`. Les listes acceptent `?page=&limit=&sort=&q=` et renvoient `{ <éléments>, total, page, pages }` (+ `compteurs` par statut pour les pastilles de filtre). Une ressource qui appartient à un autre utilisateur répond 404, comme une ressource inexistante.

### Authentification et profil

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| POST | `/auth/signup` | public (limité) | Inscription client ou agence |
| POST | `/auth/login` | public (limité) | Connexion, renvoie `{ token, user }` |
| GET | `/users/me` | connecté | Profil complet (CIN en clair pour son propriétaire) |
| PUT | `/users/me` | connecté | Nom, téléphone, adresse, CIN (8 chiffres, unique), registre de commerce (agence) |
| PUT | `/users/me/password` | connecté | `{ currentPassword, newPassword }`, vérifie le mot de passe actuel |
| POST / DELETE | `/users/me/photo` | connecté | Photo de profil (multipart, champ `photo`, 3 Mo) |
| POST | `/users/me/piece` | connecté | Photo de la pièce d'identité ou du permis (champ `piece`, 5 Mo), stockée dans le dossier privé |
| POST | `/users/me/correction-faite` | connecté | L'utilisateur indique avoir corrigé (refusé s'il n'a rien modifié) : la demande passe « à vérifier » et son auteur est notifié |
| GET | `/users/:id/piece` | propriétaire, admin, ou l'agence qui a une demande de correction ouverte | Lecture de la pièce (jamais mise en cache) |
| PUT | `/users/:id/verify` | admin | `{ verified }` : badge « vérifié » (profil complet exigé) ; l'utilisateur est notifié dans les deux cas |
| POST | `/users/:id/correction` | admin | `{ message }` : demande de correction, notifiée et affichée en bannière chez l'utilisateur |
| POST | `/users/:id/correction/valider` | admin | Valide une correction « à vérifier » (la demande est close, l'utilisateur notifié) |
| POST | `/users/:id/correction/redemander` | admin | `{ message }` : correction non conforme, nouvelle demande |

### Catalogue et voitures

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| GET | `/cars` | public | Voitures approuvées ; filtres `ville`, `prixMin`, `prixMax`, `carburant`, `boite`, `places`, `dateDebut`, `dateFin` (disponibilité), `tri=recent\|prix_asc\|prix_desc\|note` |
| GET | `/cars/options` | public | Carburants, boîtes, villes, prix min et max |
| GET | `/cars/:id` | public | Détail et dates déjà prises |
| GET | `/cars/mine` | agence | Ses voitures, avec locations, revenu et note de chacune |
| POST | `/uploads/cars` | agence | 1 à 6 photos (champ `photos`) → `{ urls }` |
| POST / PUT / DELETE | `/cars`, `/cars/:id` | agence propriétaire | Ajout, modification (retour en validation), suppression |

### Réservations

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| POST | `/bookings` | client au profil complet | Réservation (403 `PROFIL_INCOMPLET` sinon) |
| GET | `/bookings/mine` | client | Ses réservations (filtre `statut`, recherche) |
| GET | `/bookings/:id` | client, agence ou admin concernés | Détail + chronologie, avis et réclamations liés |
| GET | `/bookings/:id/receipt` | client ou agence, réservation confirmée | Reçu PDF (n° de reçu, détail du prix, QR code de vérification) |
| GET | `/recus/verifier/:numero?c=<signature>` | public (ouvert par le QR code) | Page HTML « Reçu authentique », « Reçu plus valable » ou « Reçu non reconnu ». La signature (HMAC avec `JWT_SECRET`) empêche de fabriquer un faux QR ; le détail affiché vient de la base |
| PATCH | `/bookings/:id/annuler` | client propriétaire | Annulation avant le départ |
| GET | `/bookings/agence` | agence | Réservations reçues (CIN du client masqué : `12****78`) |
| GET | `/bookings/agence/calendrier?mois=AAAA-MM` | agence | Réservations du mois par voiture |
| PATCH | `/bookings/:id/statut` | agence propriétaire | `{ statut: "confirmee" \| "refusee" }` |
| POST | `/bookings/:id/correction` | agence | `{ message }` : demande de correction à son client (réservation en attente ou confirmée) |
| POST | `/bookings/:id/correction/valider` | agence | Valide la correction qu'elle a demandée |
| POST | `/bookings/:id/correction/redemander` | agence | `{ message }` : correction non conforme, nouvelle demande |
| GET | `/bookings/:id/historique-client` | agence | PDF : historique du client de cette réservation, limité aux voitures de l'agence (CIN masqué) |
| GET | `/bookings/export?format=csv\|pdf` | agence, admin | Export de la liste filtrée |

### Avis, réclamations, favoris, notifications

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| GET | `/reviews/car/:carId` | public | Avis d'une voiture |
| POST | `/reviews` | client | Avis sur sa location terminée (un par réservation) |
| GET | `/reviews/mine` | client | Ses avis + locations terminées « à noter » |
| GET | `/reviews/agence` | agence | Avis reçus + répartition des notes |
| GET | `/reviews` | admin | Tous les avis (filtre `note`) |
| DELETE | `/reviews/:id` | auteur ou admin | Suppression |
| POST | `/complaints` | client | Réclamation sur une de ses réservations |
| GET | `/complaints/mine` | client | Ses réclamations |
| GET / PATCH | `/complaints`, `/complaints/:id` | admin | Liste, réponse `{ reponse, statut }` |
| GET | `/favorites`, `/favorites/ids` | client | Favoris (voitures retirées marquées indisponibles) |
| POST / DELETE | `/favorites`, `/favorites/:carId` | client | Ajouter `{ car }` / retirer |
| GET | `/notifications`, `/notifications/count` | connecté | Notifications, nombre de non lues |
| PATCH | `/notifications/tout-lu`, `/notifications/:id/lu` | connecté | Marquer comme lues |
| DELETE | `/notifications/:id` | connecté | Supprimer |

### Tableaux de bord et administration

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| GET | `/dashboard/client` | client | Chiffres de l'accueil client |
| GET | `/dashboard/agence` | agence | Chiffres, demandes, départs, série de 6 mois |
| GET | `/dashboard/agence/revenus?annee=` | agence | Revenus par mois et par voiture |
| GET | `/admin/stats` | admin | Chiffres, séries mensuelles (dont inscriptions), activité récente |
| GET | `/admin/cars` | admin | Voitures (filtre `statut`) |
| PATCH / DELETE | `/admin/cars/:id/statut`, `/admin/cars/:id` | admin | Modération, suppression |
| GET | `/admin/users` | admin | Comptes (filtres `role`, `etat=suspendu\|verifie\|a_verifier\|incomplet`), CIN en clair |
| PATCH | `/admin/users/:id/suspension` | admin | `{ suspendu }` |
| DELETE | `/admin/users/:id` | admin | Suppression (refusée si une location confirmée est en cours ou à venir) |
| GET | `/admin/users/:id/historique` | admin | PDF : historique complet d'un client (réservations, avis, réclamations, activité) ou d'une agence (voitures, réservations reçues avec client et date de la demande, avis, réclamations, activité) |
| GET | `/admin/bookings` | admin | Toutes les réservations |
| GET | `/admin/activity` | admin | Journal d'activité (filtres `action`, `role`) |

## Collections MongoDB

| Collection | Contenu |
|---|---|
| `users` | Comptes ; `photo`, `cin` (caché par défaut, unique), `pieceIdentite` (cachée), `registreCommerce`, `profileComplete`, `verified`, `suspendu` |
| `cars` | Voitures des agences, statut de modération |
| `bookings` | Réservations ; `historique` (chronologie des statuts), `numeroRecu` |
| `reviews` | Avis (un par réservation) |
| `complaints` | Réclamations et réponses |
| `favorites` | Voitures mises de côté par un client (couple client + voiture unique) |
| `notifications` | Notifications internes (réservation, voiture, réclamation, avis, compte) |
| `activitylogs` | Journal d'activité : qui a fait quoi et quand |

## Structure

```
backend/
  server.js               démarrage (vérifie les variables d'environnement, connexion MongoDB)
  scripts/seed.js         données de démonstration (garde-fou --force)
  scripts/smoke-test.js   tests de l'API de bout en bout
  postman/                collection et environnement Postman
  uploads/                photos publiques (ignoré par git)
  private-uploads/        pièces d'identité, non servies (ignoré par git)
  src/app.js              middlewares (helmet, cors, morgan, json, rate limit) et routes
  src/models/             User, Car, Booking, Review, Complaint, Favorite, Notification, ActivityLog
  src/controllers/        logique de chaque route (try/catch dans chaque contrôleur)
  src/routes/
  src/middleware/         auth.js (protect, requireRole, adminOnly), error.js
  src/utils/              validate, paginate, notify, activity, documents (PDF, CSV), stats, cin, uploads, catalogue
frontend/src/
  lib/api.js              seul fichier qui appelle fetch et touche au localStorage
  hooks/                  useAuth, useFetch, useListe (listes paginées, paramètres dans l'URL), useNotifications, usePopover
  components/layout/      DashboardLayout, Sidebar, UserMenu, NotificationBell, Header, AppLayout…
  components/ui/          Button, Input, Select, Badge, Modal, ConfirmDialog, DataTable, Skeleton, EmptyState, Avatar…
  components/charts/      MonthlyChart (Recharts)
  components/forms/       formulaires (profil, mot de passe, voiture, réservation, avis, réclamation…)
  pages/                  une page par route ; les pages des espaces sont chargées à la demande (React.lazy)
```

## Captures d'écran

Placez vos captures dans `docs/screenshots/` puis référencez-les ici, par exemple :

<!--
![Accueil client](docs/screenshots/client-accueil.png)
![Accueil agence](docs/screenshots/agence-accueil.png)
![Tableau de bord administrateur](docs/screenshots/admin-accueil.png)
![Calendrier de l'agence](docs/screenshots/agence-calendrier.png)
-->

## Notes techniques

- **Dates** : une location va du jour de départ (inclus) au jour de retour (non facturé). Les dates sont stockées à minuit UTC et affichées en UTC pour ne jamais décaler d'un jour.
- **CIN** : 8 chiffres, vérifiés côté client et côté serveur, unique (index partiel). Jamais dans une liste publique ; l'agence voit `12****78`, seuls le propriétaire et l'administrateur le voient en entier.
- **Fichiers** : le serveur vérifie le format réel d'une image (ses premiers octets, pas son nom) et lui donne un nom aléatoire ; seule l'URL est enregistrée en base. Les pièces d'identité vont dans un dossier qui n'est jamais servi : on ne les lit que par une route authentifiée.
- **Effets secondaires** : les notifications et le journal d'activité ne font jamais échouer l'action principale.
- **Graphiques** : un seul axe par graphique (revenus et nombres sont dans deux graphiques séparés), une légende dès qu'il y a deux séries, et un tableau des valeurs sous chaque graphique. Les deux couleurs (ambre et bleu) ont été vérifiées pour le daltonisme dans les deux thèmes.
- **Accessibilité** : navigation au clavier, modales natives `<dialog>`, statuts écrits en toutes lettres (jamais la couleur seule), états de chargement, vides et d'erreur sur chaque page.
- **Lint** : le gabarit Vite actuel fournit **oxlint** (`npm run lint`).
- **Animations** de l'accueil public : GSAP + ScrollTrigger dans `useGSAP` et `gsap.matchMedia()` ; seuls `transform` et `opacity` sont animés, et rien n'est animé avec « réduire les animations ».
- **Thème** : sombre par défaut, thème clair avec le bouton soleil/lune (préférence enregistrée).

## Crédits

Images générées par IA avec Figma : photo d'accueil, photos des voitures du jeu de données et six voitures de design générique (sans logo), retouchées et détourées avec Adobe pour les sections de l'accueil et les pages de connexion. Les voitures et les lieux sont fictifs. Avatars de démonstration générés par le script de seed.
