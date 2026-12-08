# Rapport – Avis des clients et retours du professeur

**Projet** : RentCar, plateforme de location de voitures (stack MERN), LI3, TP1 à TP4
**Auteur** : Koussay Triaa
**Date** : 7 décembre 2026

---

## 1. Objectif du travail

Ce travail répond à deux demandes :

1. **Ajouter une 5ᵉ collection, `reviews` (avis)** : un client note une location terminée (1 à 5 étoiles, commentaire facultatif) ; la note moyenne s'affiche sur les voitures ; l'administrateur peut modérer.
2. **Traiter les retours du professeur** sur la première version :

| Retour du professeur | Réponse apportée |
|---|---|
| `ProtectedRoute` ne sécurise que l'interface : vérifier les permissions sur chaque endpoint, surtout réservations et voitures | Déjà en place, documenté endpoint par endpoint (section 6), et appliqué de la même façon aux avis |
| Ne pas dépendre d'un dossier local `uploads/` en production ; valider type et taille des fichiers | Stockage Cloudinary en option ; validation déjà en place (vrai format, 5 Mo, 6 fichiers) |
| Regrouper le code par fonctionnalité si le projet grandit | Proposé comme évolution, avec l'arborescence cible (section 9) |
| Documenter le schéma de la base et les migrations | Schéma complet avec diagramme (section 5) ; migrations expliquées (section 6.4) |

Contraintes respectées : architecture du cours (TP4), `route → middleware → contrôleur → modèle`, `try/catch` dans chaque contrôleur, `middleware/error.js`, `lib/api.js` seul fichier qui appelle `fetch`, séparation formulaire / page, Tailwind, messages en français, aucune fonctionnalité existante cassée.

---

## 2. Fonctionnalité « Avis des clients »

### 2.1 Règles métier

- Seul un **client** peut donner un avis, et seulement sur **sa propre réservation**.
- La réservation doit être **terminée** : statut `confirmee` (acceptée par l'agence) **et** jour du retour passé. Une réservation en attente, annulée ou refusée ne peut pas être notée.
- **Un seul avis par réservation** (index unique en base).
- Note : nombre **entier de 1 à 5**. Commentaire : facultatif, **500 caractères** maximum.
- Les avis d'une voiture sont **publics**, mais seul le **nom** du client est affiché (jamais son e-mail ni son téléphone).
- Le client peut **supprimer son avis** (il peut alors en redonner un) ; l'**administrateur** peut supprimer n'importe quel avis.
- Une agence ne peut ni donner ni supprimer d'avis.

### 2.2 Ce que voit chaque utilisateur

| Utilisateur | Où | Ce qui a été ajouté |
|---|---|---|
| Visiteur / client | Catalogue (`CarCard`) | Étoiles, note moyenne et nombre d'avis sur chaque carte, ou « Pas encore d'avis » |
| Visiteur / client | Fiche voiture (`CarDetailPage`) | Note moyenne sous le titre, section « Avis des clients » avec la liste des avis |
| Client | Mes réservations (`MyBookingsPage`) | Bouton **« Donner mon avis »** sur les locations terminées (section Historique), formulaire dans une fenêtre, avis affiché sur la réservation avec un lien « Supprimer » |
| Administrateur | Tableau de bord (`DashboardPage`) | Section « Avis des clients » : auteur, voiture, date, note, commentaire, bouton « Supprimer l'avis » avec confirmation |

### 2.3 API

Toutes les routes sont montées sur `/api/reviews` (`routes/review.routes.js`).

| Méthode | Route | Middlewares | Réponse | Rôle |
|---|---|---|---|---|
| GET | `/api/reviews/car/:carId` | aucun (public) | `{ reviews, moyenne, nombre }` | Avis d'une voiture du catalogue |
| POST | `/api/reviews` | `protect`, `requireRole("client")` | `{ review }` (201) | Donner un avis `{ booking, note, commentaire? }` |
| GET | `/api/reviews/mine` | `protect`, `requireRole("client")` | `{ reviews }` | Avis du client connecté |
| GET | `/api/reviews` | `protect`, `adminOnly` | `{ reviews }` | Tous les avis (modération) |
| DELETE | `/api/reviews/:id` | `protect`, `requireRole("client", "admin")` | `{ message }` | Supprimer : l'auteur, ou un admin |

En plus, `GET /api/cars` et `GET /api/cars/:id` renvoient maintenant pour chaque voiture un champ `avis: { moyenne, nombre }`, calculé en une seule agrégation MongoDB pour toute la liste.

### 2.4 Messages d'erreur (en français)

| Cas | Code | Message |
|---|---|---|
| Pas de token | 401 | « Non autorisé : token manquant. » |
| Compte agence ou admin qui donne un avis | 403 | « Accès refusé pour votre type de compte. » |
| Identifiant mal formé | 400 | « Réservation invalide. » / « Identifiant invalide. » |
| Note hors limites ou non entière | 400 | « La note doit être un nombre entier de 1 à 5. » |
| Commentaire trop long | 400 | « Le commentaire ne doit pas dépasser 500 caractères. » |
| Réservation d'un autre client | 404 | « Réservation introuvable. » |
| Location non terminée | 400 | « Réservation non terminée : vous pourrez donner votre avis après le retour de la voiture. » |
| Deuxième avis sur la même réservation | 409 | « Vous avez déjà donné votre avis sur cette réservation. » |
| Voiture supprimée entre-temps | 404 | « Cette voiture n'existe plus : impossible de donner un avis. » |
| Avis d'un autre client (suppression) | 404 | « Avis introuvable. » |
| Erreur inattendue | 500 | « Erreur serveur. » |

### 2.5 Chemin d'une requête : un client donne son avis

1. **Page** `MyBookingsPage.jsx` : ouvre `ReviewForm.jsx` dans une fenêtre.
2. **Formulaire** `ReviewForm.jsx` : gère la note et le commentaire, valide (note obligatoire, 500 caractères max), affiche les erreurs, puis transmet les données à la page par `onSubmit`.
3. **`lib/api.js`** : `createReview()` envoie `POST /api/reviews` avec le token.
4. **Route** `review.routes.js` : `protect` (token valide, compte relu en base, non suspendu) → `requireRole("client")`.
5. **Contrôleur** `review.controller.js` → `createReview` (dans un `try/catch`) : valide l'entrée, cherche la réservation avec `client: req.user.id`, vérifie qu'elle est terminée et sans avis, crée l'avis.
6. **Modèle** `Review.js` : enregistre dans la collection `reviews`.
7. **Réponse** `{ review }` ; la page met la liste à jour sans recharger et affiche « Merci ! Votre avis est publié sur la page de la voiture. »

### 2.6 Données de démonstration

Le script `npm run seed` crée maintenant **3 avis** (Mercedes GLA 4★, Golf 8 3★, Camry Hybrid 5★) et laisse **2 locations terminées sans avis** (Ford Explorer de Yasmine, BMW Série 4 de Karim) pour montrer le bouton « Donner mon avis ».

---

## 3. Stockage des photos : local ou Cloudinary

Seul `backend/utils/uploads.js` (et `.env.example`) a changé ; les contrôleurs et la base sont identiques.

| | Dossier local (par défaut) | Cloudinary (production) |
|---|---|---|
| Activation | rien à configurer | `CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>` dans `backend/.env` |
| URL enregistrée dans `Car.images` | `/uploads/cars/<nom>.webp` | `https://res.cloudinary.com/<cloud>/image/upload/.../rentcar/cars/<nom>.webp` |
| Intérêt | démo sans compte | stockage durable (le disque d'un hébergeur est souvent effacé à chaque déploiement), servi par un CDN |

Points importants :

- **Validation identique dans les deux cas** : vrai format lu dans les premiers octets du fichier (JPEG, PNG ou WebP), 5 Mo maximum par photo, 6 photos maximum, nom aléatoire choisi par le serveur.
- **Envois signés** : la signature SHA-1 est calculée avec le secret, qui ne quitte jamais le serveur.
- **Nettoyage** : une photo retirée ou une voiture supprimée est effacée (sur le disque ou sur Cloudinary) ; une photo envoyée mais jamais utilisée est supprimée après 24 h. Seules les photos envoyées par l'application (dossier `rentcar/cars`) peuvent être supprimées.
- **Aucune dépendance ajoutée** : l'API REST de Cloudinary est appelée avec `fetch` et `FormData` de Node ; `package.json` n'a pas changé.
- Une valeur `CLOUDINARY_URL` mal formée **bloque le démarrage** avec un message clair, au lieu de revenir en silence au disque local.

---

## 4. Architecture

```
backend/src/
  models/        User, Car, Booking, Complaint, Review         ← Review.js ajouté
  controllers/   auth, car, booking, complaint, review, admin, upload
  routes/        auth, car, booking, complaint, review, admin, upload
  middleware/    auth.js (protect, requireRole, adminOnly), error.js (notFound, errorHandler)
  utils/         validate.js, catalogue.js, uploads.js (local ou Cloudinary)
backend/postman/ collection + environnement Postman
frontend/src/
  lib/api.js                 apiRequest + createReview, deleteReview
  components/forms/          … + ReviewForm.jsx
  components/ui/             … + Stars.jsx (étoiles et note moyenne)
  components/                … + ReviewList.jsx
  pages/                     MyBookingsPage, CarDetailPage, DashboardPage modifiées
```

Le détail complet est dans `ARCHITECTURE.md`.

---

## 5. Schéma de la base de données

MongoDB, 5 collections gérées par Mongoose. Chaque document a aussi `_id`, `createdAt` et `updatedAt`.

```mermaid
erDiagram
    USER ||--o{ CAR : "publie (agence)"
    USER ||--o{ BOOKING : "réserve (client)"
    CAR ||--o{ BOOKING : "est réservée"
    BOOKING ||--o{ COMPLAINT : "fait l'objet de"
    USER ||--o{ COMPLAINT : "envoie (client)"
    BOOKING ||--o| REVIEW : "reçoit au plus un"
    USER ||--o{ REVIEW : "écrit (client)"
    CAR ||--o{ REVIEW : "est notée"

    USER {
        ObjectId _id
        String nom
        String email "unique"
        String password "hash bcrypt, jamais renvoyé"
        String role "client | agence | admin"
        String telephone
        Boolean suspendu
    }
    CAR {
        ObjectId _id
        String marque
        String modele
        Number annee
        Number prixParJour
        String ville
        String carburant
        String boite
        Number places
        String_array images "URL des photos"
        String description
        String statut "en_attente | approuvee | refusee"
        ObjectId owner "→ User (agence)"
    }
    BOOKING {
        ObjectId _id
        ObjectId car "→ Car"
        ObjectId client "→ User"
        Date dateDebut
        Date dateFin
        Number prixTotal
        String statut "en_attente | confirmee | annulee | refusee"
    }
    COMPLAINT {
        ObjectId _id
        ObjectId booking "→ Booking"
        ObjectId client "→ User"
        String message
        String statut "ouverte | resolue"
        String reponse
    }
    REVIEW {
        ObjectId _id
        ObjectId client "→ User"
        ObjectId car "→ Car"
        ObjectId booking "→ Booking, unique"
        Number note "entier de 1 à 5"
        String commentaire "500 caractères max"
    }
```

**Collection `reviews`** :

| Champ | Type | Règles |
|---|---|---|
| `client` | ObjectId → `users` | obligatoire, pris dans le token (jamais envoyé par le navigateur) |
| `car` | ObjectId → `cars` | obligatoire, pris dans la réservation ; sert à calculer la moyenne d'une voiture sans passer par les réservations |
| `booking` | ObjectId → `bookings` | obligatoire, **unique** : un avis par réservation |
| `note` | Number | obligatoire, entier de 1 à 5 |
| `commentaire` | String | facultatif, 500 caractères max, espaces retirés |

Index : `booking` (unique), `car + createdAt` (liste des avis d'une voiture), `client` (« mes avis »).

---

## 6. Sécurité et limites

### 6.1 Permissions vérifiées sur le serveur, à chaque endpoint

`ProtectedRoute` ne fait que masquer des pages. La protection réelle est sur l'API, à deux niveaux :

1. **Le rôle, dans la route** : `protect` vérifie le token et relit le compte en base (un compte suspendu est refusé aussitôt), puis `requireRole(...)` ou `adminOnly`. 401 = non connecté, 403 = mauvais rôle.
2. **La propriété, dans le contrôleur** : chaque requête filtre par l'utilisateur connecté. La ressource d'un autre répond **404**, comme si elle n'existait pas.

| Ressource | Rôle exigé (route) | Contrôle de propriété (contrôleur) |
|---|---|---|
| Voitures : `/mine`, création, modification, suppression | agence (`car.routes.js:14`) | `owner: req.user.id` (`car.controller.js:181`, `:194`, `:211`, `:234`) |
| Réservations du client | client (`booking.routes.js:16-18`) | `client: req.user.id` (`booking.controller.js:46`, `:78`, `:95`) |
| Réservations de l'agence | agence (`booking.routes.js:21-22`) | voitures de l'agence seulement (`:117`), propriétaire vérifié avant de changer le statut (`:140`) |
| Réclamations | client ou admin (`complaint.routes.js:15-20`) | `client: req.user.id` (`complaint.controller.js:24`, `:48`) |
| **Avis** | client ou admin (`review.routes.js:17-24`) | réservation du client (`review.controller.js:58`) ; suppression limitée à l'auteur sauf pour l'admin (`:113`) |
| Administration | admin (`admin.routes.js:14`) | — |
| Envoi de photos | agence (`upload.routes.js:8`) | — |

Autres protections : identifiants vérifiés avant chaque requête, champs en liste blanche (le navigateur ne choisit jamais `owner`, `client`, `car` ni `statut`), `helmet`, CORS limité au frontend, limite de tentatives de connexion, mot de passe jamais renvoyé.

### 6.2 Validation des fichiers

- 5 Mo maximum par photo, 6 photos maximum par envoi (multer).
- Format réel vérifié dans les premiers octets : un fichier renommé en `.jpg` est refusé (« Formats acceptés : JPEG, PNG ou WebP. »).
- Nom aléatoire de 32 caractères ; l'extension vient du format vérifié.

### 6.3 Revue de sécurité du nouveau code

Une revue de sécurité a été faite sur tout le nouveau code (avis, stockage Cloudinary). **Une faille a été trouvée et corrigée** :

- **Problème** : une même photo Cloudinary peut avoir plusieurs URL (avec ou sans numéro de version, autre extension). Le nettoyage vérifiait l'URL exacte avant de supprimer. Une agence aurait pu enregistrer une variante de l'URL de la photo d'une autre agence, puis supprimer sa propre voiture, et la photo de l'autre agence aurait été effacée.
- **Correction** : la vérification se fait maintenant par l'**identifiant** de la photo dans toutes les voitures, quelle que soit la forme de l'URL. Un test reproduit l'attaque et vérifie qu'elle est refusée.
- Le stockage local n'était pas concerné (une seule forme d'URL possible).

Aucun autre problème trouvé (injection NoSQL, accès aux avis d'autrui, fuite de données personnelles, XSS).

### 6.4 Migrations

Il n'y a **pas de migrations** : avec Mongoose, le schéma est défini dans le code et MongoDB n'impose pas de structure. Un nouveau champ avec une valeur par défaut s'applique aux anciens documents à la lecture, et les index sont créés au démarrage. L'ajout de la collection `reviews` n'a donc demandé aucune migration. Pour un changement qui doit réécrire les données existantes (renommer ou remplir un champ), l'étape suivante serait **migrate-mongo** : des scripts `up` / `down` versionnés et une collection `changelog` qui retient ceux déjà appliqués.

---

## 7. Tests et vérifications

| Vérification | Résultat |
|---|---|
| Tests de l'API des avis sur une base jetable (`rentcarDB_test`) : rôles, propriété, validation, location non terminée, doublon, deux envois simultanés, moyenne dans le catalogue, suppression | **38 / 38** |
| Collection Postman `backend/postman/` exécutée avec newman | **27 requêtes, 51 assertions, 0 échec** |
| Mode Cloudinary, testé sans compte avec des réponses simulées : signature identique à l'exemple de la documentation Cloudinary, envoi, suppression, balayage des orphelines, attaque de la section 6.3 | **16 / 16** |
| Envoi local inchangé : vraie image acceptée, faux fichier refusé | OK |
| Lint (`oxlint`) et build Vite | propres |
| Captures d'écran : catalogue, fiche voiture, Mes réservations (formulaire vide, erreur, rempli, après envoi), tableau de bord ; 1440 et 390 px ; thème clair et sombre | OK, aucune erreur dans la console |
| Accessibilité : les étoiles sont de vrais boutons radio (flèches du clavier, contour de focus visible, lu « 3 sur 5 : Correct » par les lecteurs d'écran) | OK |
| Non-régression : réclamations, options du catalogue, voitures, envoi de photos | OK |

La vraie base `rentcarDB` n'a jamais été utilisée pour les tests automatiques.

---

## 8. Lancer et tester l'application

### 8.1 Démarrage

MongoDB tourne comme service Windows. Ouvrir deux terminaux depuis le dossier `carrental` :

```bash
# Terminal 1 : API sur http://localhost:5000
cd backend
npm run dev

# Terminal 2 : site sur http://localhost:5173
cd frontend
npm run dev
```

Facultatif : `CLOUDINARY_URL=...` dans `backend/.env` pour stocker les photos sur Cloudinary.

### 8.2 Comptes de démonstration (`npm run seed`)

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `admin@rentcar.test` | `Admin123!` |
| Agence | `atlas@rentcar.test` | `Agence123!` |
| Client | `karim@rentcar.test` | `Client123!` |
| Client | `yasmine@rentcar.test` | `Client123!` |

Attention : `npm run seed` vide la base avant de la remplir.

### 8.3 Réservations terminées ajoutées pour la démonstration

L'application refuse les dates passées à la réservation : une location réservée aujourd'hui ne sera « terminée » qu'après sa date de retour. Pour pouvoir montrer les avis tout de suite, **5 locations terminées et confirmées ont été ajoutées directement dans la base** pour le compte client « koussay triaa » :

| Voiture | Dates | Prix |
|---|---|---|
| kongo 2026 | 25 – 28 nov. 2026 | 420 DT |
| Ford Explorer | 10 – 13 nov. 2026 | 840 DT |
| Mercedes-Benz GLA | 1 – 4 nov. 2026 | 720 DT |
| Tesla Model 3 | 20 – 22 oct. 2026 | 440 DT |
| Porsche 911 Carrera | 5 – 7 oct. 2026 | 1 300 DT |

Elles comptent dans le chiffre d'affaires de l'administrateur (+ 3 720 DT) et peuvent être supprimées après la soutenance.

### 8.4 Scénario de démonstration

1. **Mes réservations** : une réservation « En attente » (section À venir) n'a pas de bouton d'avis, car la location n'a pas eu lieu.
2. Section **Historique** → **Donner mon avis** → « Publier mon avis » sans étoile : message « Choisissez une note de 1 à 5 étoiles. »
3. Choisir 4 étoiles, écrire un commentaire, publier : l'avis apparaît sur la réservation et le bouton disparaît (un seul avis par réservation).
4. **Fiche de la voiture** et **catalogue** : la note moyenne et l'avis sont affichés ; seul le nom du client est visible.
5. **Tableau de bord administrateur** → « Avis des clients » → supprimer un avis : la moyenne est recalculée.
6. **Postman**, dossier « 3. Avis (reviews) » : sans token → 401, compte agence → 403, réservation d'un autre client → 404, deuxième avis → 409. Cela montre que la sécurité ne dépend pas de l'interface React.

---

## 9. Évolutions possibles

- **Regrouper le code par fonctionnalité** si le projet grandit. Le code est aujourd'hui rangé par type de fichier, comme dans le TP4, ce qui reste lisible pour 6 ressources. Avec plus de fonctionnalités :
  ```
  src/features/
    auth/      auth.routes.js, auth.controller.js
    cars/      car.routes.js, car.controller.js, Car.js
    bookings/  booking.routes.js, booking.controller.js, Booking.js
    reviews/   review.routes.js, review.controller.js, Review.js
  ```
- Migrations versionnées avec migrate-mongo.
- Répondre à un avis côté agence ; signaler un avis abusif.
- Paiement en ligne ; découpage du JavaScript par page pour un premier chargement plus léger.

### Limites connues

- L'envoi réel vers Cloudinary n'a pas été essayé avec un vrai compte (testé avec des réponses simulées).
- Un avis ne peut être donné qu'après la date de retour : en usage normal, pas de démonstration possible sans locations passées (d'où la section 8.3).
- Le fichier JavaScript compilé dépasse 500 Ko (simple avertissement de Vite).

---

## 10. Fichiers créés et modifiés

**Créés**

| Fichier | Rôle |
|---|---|
| `backend/src/models/Review.js` | Modèle Mongoose + calcul de la note moyenne par voiture |
| `backend/src/controllers/review.controller.js` | `getCarReviews`, `createReview`, `getMyReviews`, `deleteReview`, `getReviews` |
| `backend/src/routes/review.routes.js` | Routes `/api/reviews` avec les middlewares de rôle |
| `backend/postman/RentCar.postman_collection.json`, `RentCar.postman_environment.json` | Tests Postman (cas normaux et cas d'erreur) |
| `frontend/src/components/forms/ReviewForm.jsx` | Formulaire : étoiles + commentaire, validation, erreurs |
| `frontend/src/components/ReviewList.jsx` | Liste des avis d'une voiture |
| `frontend/src/components/ui/Stars.jsx` | Affichage des étoiles et de la note moyenne |
| `ARCHITECTURE.md` | Architecture du projet |
| `RAPPORT.md` | Ce rapport |

**Modifiés**

| Fichier | Changement |
|---|---|
| `backend/src/app.js` | Montage de `/api/reviews` |
| `backend/src/controllers/car.controller.js` | Champ `avis: { moyenne, nombre }` sur les voitures |
| `backend/src/utils/uploads.js` | Stockage Cloudinary facultatif, nettoyage sécurisé |
| `backend/.env.example` | Variable `CLOUDINARY_URL` |
| `backend/scripts/seed.js` | 3 avis de démonstration |
| `frontend/src/lib/api.js` | `createReview`, `deleteReview` |
| `frontend/src/components/CarCard.jsx` | Note moyenne sur les cartes |
| `frontend/src/pages/CarDetailPage.jsx` | Note moyenne + section « Avis des clients » |
| `frontend/src/pages/MyBookingsPage.jsx` | Bouton « Donner mon avis », avis affiché, suppression |
| `frontend/src/pages/DashboardPage.jsx` | Modération des avis |
| `PROJET.md`, `README.md` | Schéma, sécurité, évolutions, nouvelles routes |

Le travail est enregistré dans Git : commit `f8c614f`, branche `rentcar-avis-design`.
