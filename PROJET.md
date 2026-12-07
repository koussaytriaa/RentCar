# RentCar – Résumé du travail

Projet LI3 (TP1 à TP4) : plateforme de location de voitures entre agences tunisiennes et clients, en stack MERN (MongoDB, Express, React, Node).

## 1. Ce que fait l'application

| Rôle | Ce qu'il peut faire |
|---|---|
| **Visiteur** | Parcourir le catalogue, filtrer par ville, dates, carburant, boîte et prix |
| **Client** | Réserver des dates, annuler avant le départ, envoyer une réclamation, noter une location terminée (1 à 5 étoiles + commentaire) |
| **Agence** | Publier ses voitures avec ses propres photos (envoyées depuis son ordinateur ou son téléphone), confirmer ou refuser les demandes |
| **Administrateur** | Valider ou refuser les voitures, supprimer une voiture, suspendre ou réactiver un compte client ou agence, répondre aux réclamations, supprimer un avis, suivre le chiffre d'affaires |

Tout est en français (interface, messages d'erreur, routes : `/accueil`, `/login`, `/inscription`, `/dashboard`…).

## 2. Architecture respectée (cours TP4)

Chemin d'une requête : **Page React → Route → Middleware (`protect`, `requireRole`, `adminOnly`) → Contrôleur → Modèle → MongoDB.**

- **Backend** (`backend/`) : Express 5, Mongoose, JWT, bcryptjs, helmet, cors, morgan, rate-limit. Dossiers `models/`, `controllers/`, `routes/`, `middleware/`, `utils/`. Le serveur n'écoute qu'après la connexion MongoDB.
- **Gestion des erreurs** : chaque fonction de contrôleur a son propre `try/catch` (comme demandé au TP) et répond `{ message }` en français. En complément, `middleware/error.js` fournit `notFound` (404 pour une route inconnue) et `errorHandler`, dernier filet de sécurité (JSON mal formé, valeur déjà utilisée, erreur Mongoose oubliée), montés à la fin de `app.js`.
- **Frontend** (`frontend/`) : React 19, Vite, React Router, Tailwind v4. `lib/api.js` est le seul fichier qui appelle `fetch`. `ProtectedRoute` gère l'accès par rôle. Les formulaires reçoivent `onSubmit` / `onUpload` en props et ce sont les pages qui font les appels API.
- **Base** : MongoDB local, `rentcarDB`, 5 collections (voir section 5). Un script `npm run seed` crée des données de démonstration.

## 3. Ce qui a été construit, par étapes

1. **Application complète** : authentification (inscription, connexion, 3 rôles), catalogue avec filtres, réservations sans chevauchement de dates, réclamations, tableau de bord administrateur avec graphique du chiffre d'affaires.
2. **Revue de sécurité** : aucune faille exploitable trouvée.
3. **Modération par l'administrateur** :
   - suppression d'une voiture (refusée si une location confirmée est en cours ou à venir ; les demandes en attente sont alors refusées) ;
   - suspension et réactivation des comptes (champ `suspendu` sur `User`) : un compte suspendu ne peut plus se connecter, ses voitures disparaissent du catalogue et ses demandes en attente sont annulées ou refusées.
4. **Envoi de photos depuis l'ordinateur ou le téléphone** (au lieu de coller une URL) :
   - le navigateur réduit l'image (1 600 px, WebP) avant l'envoi ;
   - le serveur vérifie le vrai format du fichier (JPEG, PNG ou WebP, pas seulement l'extension), lui donne un nom aléatoire et le sert en lecture seule ;
   - une photo retirée ou une voiture supprimée efface le fichier ; une photo jamais utilisée est supprimée au bout de 24 h.
5. **Correctifs d'affichage mobile** sur la page agence.
6. **Refonte du design et animations** (partie frontend uniquement, backend inchangé) : voir ci-dessous.
7. **Avis des clients (5ᵉ collection `reviews`)** :
   - un client note de 1 à 5 étoiles, avec un commentaire facultatif (500 caractères max), une location **terminée** (confirmée et dont le jour du retour est passé), une seule fois par réservation ;
   - la note moyenne et le nombre d'avis s'affichent sur les cartes du catalogue et sur la fiche de la voiture, avec la liste des avis ;
   - bouton « Donner mon avis » dans « Mes réservations » ; le client peut supprimer son avis ;
   - l'administrateur voit tous les avis dans le tableau de bord et peut en supprimer ;
   - fichiers : `models/Review.js`, `controllers/review.controller.js`, `routes/review.routes.js` (monté sur `/api/reviews`), `components/forms/ReviewForm.jsx`, `components/ReviewList.jsx`, `components/ui/Stars.jsx`.
8. **Retours du professeur** : stockage des photos sur Cloudinary en option, et documentation du schéma, de la sécurité et des évolutions (sections 5 à 7).

## 4. Refonte du design et animations

Animations avec **GSAP + ScrollTrigger**, toujours dans `useGSAP` (nettoyage automatique au démontage) et `gsap.matchMedia()` (écran large, téléphone, « réduire les animations »). Seuls `transform` et `opacity` sont animés, pour rester fluide.

| Élément | Page / fichier | Comportement |
|---|---|---|
| Hero épinglé | `HomePage.jsx` | Zoom lent de la photo, titre qui monte ligne par ligne au chargement ; la section suivante glisse par-dessus comme un rideau |
| Compteurs | `components/Counters.jsx` | Voitures, villes et agences comptent depuis 0 quand ils deviennent visibles (valeurs venues de l'API) |
| **Vitrine horizontale** | `components/Showroom.jsx` | Section épinglée : le défilement vertical fait glisser les voitures sur le côté (pin + scrub), avec barre de progression et parallaxe des photos. Voitures chargées depuis l'API. Sur téléphone : rangée qu'on fait glisser au doigt |
| « Comment ça marche » | `components/HowItWorks.jsx` | Une ligne se dessine au défilement et allume chaque étape ; le badge passe de « En attente » à « Confirmée » |
| Cartes du catalogue | `HomePage.jsx` | Apparition par lots avec décalage (`ScrollTrigger.batch`) |
| Barre de navigation | `Header.jsx` | Transparente sur le hero, puis barre de verre floutée |
| Fonds | `AnimatedBackground.jsx` | Style nuit commun (dégradés, lueurs, grain, vignette) pour accueil, connexion, inscription et tableau de bord |

**Images** : générées avec Figma (6 voitures de design générique sans logo, fond d'accueil, fond du tableau de bord), retouchées et détourées avec Adobe, enregistrées en WebP optimisé dans `frontend/src/assets/vitrine/`.

**Accessibilité** : respect de « réduire les animations » (rien n'est épinglé ni caché), navigation au clavier dans la vitrine, valeurs des compteurs lues par les lecteurs d'écran, thème clair et sombre.

## 5. Schéma de la base de données

MongoDB, 5 collections gérées par Mongoose (`backend/src/models/`). Chaque document a aussi `_id`, `createdAt` et `updatedAt` (`timestamps: true`).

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

| Collection | Champs (type) | Relations et règles |
|---|---|---|
| `users` | `nom` (String, 80 max), `email` (String, unique, minuscules), `password` (String, hash bcrypt, `select: false`), `role` (enum `client`/`agence`/`admin`), `telephone` (String), `suspendu` (Boolean) | Un compte suspendu ne peut plus se connecter |
| `cars` | `marque`, `modele`, `ville`, `description` (String), `annee`, `prixParJour`, `places` (Number), `carburant`, `boite`, `statut` (enum), `images` ([String], 6 max) | `owner` → `users` (l'agence). Visible au catalogue seulement si `approuvee` et agence non suspendue |
| `bookings` | `dateDebut`, `dateFin` (Date, minuit UTC), `prixTotal` (Number), `statut` (enum) | `car` → `cars`, `client` → `users`. Pas de chevauchement de dates entre réservations actives |
| `complaints` | `message`, `reponse` (String, 1000 max), `statut` (enum) | `booking` → `bookings`, `client` → `users`. Une seule réclamation ouverte par réservation |
| `reviews` | `note` (Number entier 1–5), `commentaire` (String, 500 max) | `client` → `users`, `car` → `cars`, `booking` → `bookings` (**unique** : un avis par réservation) |

Index : `bookings` (voiture + statut + dates, client), `cars` (statut + ville, owner), `complaints` (client, statut), `reviews` (booking unique, voiture + date, client).

## 6. Sécurité et limites

### Permissions vérifiées côté serveur, sur chaque endpoint

`ProtectedRoute` (React) ne fait que masquer des pages. La vraie protection est sur l'API, à deux niveaux :

1. **Rôle**, dans les routes : `protect` vérifie le token et relit le compte en base (un compte suspendu ou supprimé est refusé aussitôt), puis `requireRole(...)` ou `adminOnly` vérifie le rôle (`middleware/auth.js`). 401 = pas connecté, 403 = mauvais rôle.
2. **Propriété**, dans les contrôleurs : chaque requête filtre par l'utilisateur connecté. La ressource d'un autre répond **404** (on ne révèle même pas qu'elle existe).

| Ressource | Rôle exigé (route) | Contrôle de propriété (contrôleur) |
|---|---|---|
| Voitures : lecture | public | catalogue filtré (`utils/catalogue.js`) |
| Voitures : `/mine`, création, modification, suppression | agence (`routes/car.routes.js:14`) | `owner: req.user.id` (`controllers/car.controller.js:181`, `:194`, `:211`, `:234`) |
| Réservations du client | client (`routes/booking.routes.js:16-18`) | `client: req.user.id` (`controllers/booking.controller.js:46`, `:78`, `:95`) |
| Réservations de l'agence | agence (`routes/booking.routes.js:21-22`) | voitures de l'agence seulement (`booking.controller.js:117`), propriétaire vérifié avant de changer le statut (`:140`) |
| Réclamations | client ou admin (`routes/complaint.routes.js:15-20`) | `client: req.user.id` (`controllers/complaint.controller.js:24`, `:48`) |
| Avis | client pour créer / lister les siens, admin pour tout lister (`routes/review.routes.js:17-24`) | réservation du client (`controllers/review.controller.js:58`), suppression : l'auteur, ou tout avis pour l'admin (`:113`) |
| Administration | admin (`routes/admin.routes.js:14`) | — |
| Envoi de photos | agence (`routes/upload.routes.js:8`) | — |

Autres protections : identifiants vérifiés (`isValidId`) avant chaque requête, champs modifiables en liste blanche (jamais `owner` ni `statut` envoyés par le client), `helmet`, CORS limité à `CLIENT_URL`, limite de tentatives de connexion, mot de passe jamais renvoyé.

### Validation des photos

- **Taille et nombre** : 5 Mo maximum par photo, 6 photos maximum par envoi (multer, `controllers/upload.controller.js`).
- **Type réel** : le serveur lit les premiers octets du fichier et n'accepte que JPEG, PNG ou WebP. Un fichier renommé en `.jpg` est refusé (`formatPhoto` dans `utils/uploads.js`).
- **Nom** : choisi par le serveur (32 caractères aléatoires), l'extension vient du format vérifié et jamais du nom envoyé.
- **Nettoyage** : une photo retirée ou une voiture supprimée efface le fichier ; une photo jamais utilisée est supprimée au bout de 24 h.

### Stockage des photos : local ou Cloudinary

| | Dossier local (par défaut) | Cloudinary (production) |
|---|---|---|
| Activation | rien à configurer | `CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>` dans `backend/.env` |
| URL enregistrée | `/uploads/cars/<nom>.webp`, servie par l'API | `https://res.cloudinary.com/<cloud>/image/upload/.../rentcar/cars/<nom>.webp` |
| Limite | le disque d'un hébergeur est souvent effacé à chaque déploiement | stockage durable, servi par un CDN |

Seul `utils/uploads.js` change : les contrôleurs et la base reçoivent une URL dans les deux cas. Les envois vers Cloudinary sont signés (SHA-1 avec le secret, qui ne quitte jamais le serveur) et seules les photos envoyées par l'application (dossier `rentcar/cars`) peuvent être supprimées. Une valeur `CLOUDINARY_URL` mal formée bloque le démarrage au lieu de revenir en silence au disque local.

### Migrations

Il n'y a **pas de migrations** : avec Mongoose, le schéma est défini dans le code et MongoDB n'impose pas de structure. Un nouveau champ avec une valeur par défaut (`suspendu: false`, par exemple) s'applique aux anciens documents à la lecture, et les index sont créés au démarrage. Pour un changement qui doit réécrire les données existantes (renommer un champ, le remplir), l'étape suivante serait **migrate-mongo** : des scripts `up` / `down` versionnés, et une collection `changelog` qui retient ceux déjà appliqués.

## 7. Évolutions possibles

- **Regrouper le code par fonctionnalité** si le projet grandit. Aujourd'hui le code est rangé par type de fichier (`routes/`, `controllers/`, `models/`), comme dans le TP4, ce qui reste lisible pour 6 ressources. Avec plus de fonctionnalités, chaque dossier regrouperait sa route, son contrôleur et son modèle :
  ```
  src/features/
    auth/      auth.routes.js, auth.controller.js
    cars/      car.routes.js, car.controller.js, Car.js
    bookings/  booking.routes.js, booking.controller.js, Booking.js
    reviews/   review.routes.js, review.controller.js, Review.js
  ```
- Migrations versionnées avec migrate-mongo (voir ci-dessus).
- Paiement en ligne, et découpage du JavaScript par page (`import()` dynamique) pour alléger le premier chargement.

## 8. Comptes de test

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `admin@rentcar.test` | `Admin123!` |
| Agence | `atlas@rentcar.test` | `Agence123!` |
| Agence | `sahel@rentcar.test` | `Agence123!` |
| Client | `yasmine@rentcar.test` | `Client123!` |
| Client | `karim@rentcar.test` | `Client123!` |

## 9. Lancer le projet

```bash
cd backend  && npm run dev     # API sur http://localhost:5000
cd frontend && npm run dev     # site sur http://localhost:5173
```

MongoDB doit tourner en local. Attention : `npm run seed` vide la base `rentcarDB`.

## 10. Vérifications effectuées

- Lint propre (`oxlint`) et build Vite réussi.
- Tests de l'API sur une base jetable (`rentcarDB_test`) : 33 vérifications pour la modération, 31 pour l'envoi de photos, 38 pour les avis.
- Collection Postman `backend/postman/` (avis : cas normaux et cas d'erreur, 27 requêtes, 51 assertions), exécutée sans échec avec newman.
- Mode Cloudinary testé sans compte, avec des réponses simulées : signature identique à l'exemple de la documentation Cloudinary, envoi, suppression et balayage des photos orphelines (16 vérifications).
- Revue de sécurité du nouveau code : une faille trouvée et corrigée. Avec Cloudinary, une agence pouvait faire effacer la photo d'une autre agence en enregistrant une variante de son URL puis en supprimant sa propre voiture. La vérification se fait maintenant par l'identifiant de la photo, et un test couvre ce cas.
- Captures des écrans d'avis (catalogue, fiche voiture, « Mes réservations », tableau de bord), en 1440 et 390 px, thème clair et sombre.
- Captures de l'accueil à plusieurs positions de défilement, en 1440, 1024, 820 et 390 px de large, thème clair et sombre, et avec « réduire les animations » ; aucun débordement horizontal et aucune erreur dans la console.

## 11. Limites connues

- L'envoi réel vers Cloudinary n'a pas été essayé avec un vrai compte (seulement avec des réponses simulées).
- Le paiement en ligne n'existe pas (le prix total est calculé, la location se règle à l'agence).
- Le compteur « clients » n'est pas affiché, car l'API publique ne le fournit pas ; l'accueil montre le nombre d'agences à la place.
- Le fichier JavaScript compilé dépasse 500 Ko (simple avertissement de Vite).
- Les pages client et agence n'ont reçu que le fond commun, sans nouvelle image.
