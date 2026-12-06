# RentCar

Plateforme de location de voitures entre agences tunisiennes et clients (stack MERN : MongoDB, Express, React, Node). Projet universitaire LI3, TP1 à TP4.

- **Visiteur** : parcourt le catalogue, filtre par ville, dates, carburant, boîte et prix.
- **Client** : réserve des dates, annule avant le départ, envoie une réclamation.
- **Agence** : publie ses voitures (validées par l'administrateur avant la mise en ligne), confirme ou refuse les demandes.
- **Administrateur** : modère les voitures, répond aux réclamations, suit le chiffre d'affaires et les comptes.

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

Le script **vide** les collections users, cars, bookings et complaints de `rentcarDB`, puis crée 5 comptes, 14 voitures (12 approuvées, 1 en attente, 1 refusée), 10 réservations datées par rapport au jour du lancement et 2 réclamations. Il refuse de tourner si `NODE_ENV=production`.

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
| GET | `/cars` | public | Voitures approuvées ; filtres `ville`, `prixMax`, `carburant`, `boite`, `dateDebut`, `dateFin` (exclut les voitures déjà réservées sur la période) |
| GET | `/cars/options` | public | Carburants, boîtes, villes, nombre de voitures, prix min et max |
| GET | `/cars/:id` | public | Détail d'une voiture approuvée et ses dates déjà prises |
| GET | `/cars/mine` | agence | Voitures de l'agence connectée |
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
| GET | `/admin/cars` | admin | Voitures, filtre `?statut=` |
| PATCH | `/admin/cars/:id/statut` | admin | `{ statut: "approuvee" \| "refusee" \| "en_attente" }` |
| GET | `/admin/stats` | admin | Comptes, voitures et réservations par statut, chiffre d'affaires, revenu des 6 derniers mois |
| GET | `/admin/users` | admin | Liste des comptes (sans mot de passe) |

Une ressource qui appartient à un autre utilisateur répond 404, comme une ressource inexistante.

## Structure

```
backend/
  server.js               démarrage (vérifie les variables d'environnement, connexion MongoDB)
  scripts/seed.js         données de démonstration
  src/app.js              middlewares (helmet, cors, morgan, json, rate limit) et routes
  src/config/db.js
  src/models/             User, Car, Booking, Complaint
  src/controllers/        logique de chaque route (try/catch dans chaque contrôleur)
  src/routes/
  src/middleware/         auth.js (protect, requireRole, adminOnly), error.js (notFound, errorHandler)
  src/utils/validate.js   validation des entrées, dates en jours calendaires UTC
frontend/src/
  lib/api.js              seul fichier qui appelle fetch et touche au localStorage
  AuthContext.js, ThemeContext.js
  hooks/                  useAuth, useFetch, useToggle
  components/ui/          Button, Input, Select, Badge, Card, Chips, Modal
  components/layout/      Header, Footer, AppLayout, AnimatedBackground, Logo
  components/forms/       LoginForm, SignupForm, CarForm, BookingForm, ComplaintForm, ReplyForm
  components/             CarCard, FilterBar, StatCard, RevenueChart, ProtectedRoute
  pages/                  une page par route
```

## Notes techniques

- **Dates** : une location va du jour de départ (inclus) au jour de retour (non facturé). Les dates sont stockées à minuit UTC et affichées en UTC pour ne jamais décaler d'un jour.
- **Mongoose 9** : l'option `new: true` est dépréciée ; les mises à jour utilisent `returnDocument: "after"`.
- **Lint** : le gabarit Vite actuel fournit **oxlint** (`npm run lint`) à la place d'ESLint.
- **Animations** : GSAP (entrée du hero, apparition des cartes au défilement, colonnes du graphique) et transitions CSS. Tout respecte « réduire les animations » du système.
- **Thème** : sombre par défaut, thème clair avec le bouton soleil/lune (préférence enregistrée).

## Crédits

Images générées par IA : fonds de connexion et du tableau de bord avec Canva ; image d'accueil et photos des voitures avec Figma (voiture d'accueil de design générique, sans marque). Les voitures et les lieux sont fictifs.
