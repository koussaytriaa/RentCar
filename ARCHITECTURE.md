# Architecture de RentCar

Architecture du TP4 (voir `course-architecture.md`), appliquée à une plateforme de location de voitures.

## Chemin d'une requête

**Page React → `lib/api.js` → Route → Middleware → Contrôleur → Modèle → MongoDB**

« La route reçoit, le middleware garde, le contrôleur réfléchit, le modèle parle à la base. »

Exemple, un client donne son avis :

1. `pages/MyBookingsPage.jsx` ouvre `components/forms/ReviewForm.jsx` dans une modale. Le formulaire valide la note et le commentaire, puis passe les données à la page par `onSubmit`.
2. La page appelle `createReview()` de `lib/api.js`, le seul fichier qui utilise `fetch`. Il ajoute le token de connexion.
3. `routes/review.routes.js` : `POST /api/reviews` → `protect` (token valide, compte relu en base) → `requireRole("client")`.
4. `controllers/review.controller.js` (`createReview`, dans un `try/catch`) :
   - valide l'entrée ;
   - cherche la réservation **du client connecté** (`client: req.user.id`) ;
   - vérifie qu'elle est terminée et qu'elle n'a pas déjà d'avis ;
   - crée l'avis.
5. `models/Review.js` enregistre l'avis dans la collection `reviews` (index unique sur `booking`).
6. La réponse est `{ review }` (201), ou `{ message }` en français en cas d'erreur (400, 401, 403, 404, 409).

## Dossiers

```
backend/
  server.js                 vérifie les variables d'environnement, connecte MongoDB, puis écoute
  .env / .env.example       PORT, MONGO_URI, CLIENT_URL, JWT_SECRET, JWT_EXPIRES_IN, ALLOW_ADMIN_SIGNUP, CLOUDINARY_URL
  scripts/seed.js           données de démonstration (vide puis remplit les 5 collections)
  postman/                  collection + environnement Postman (baseUrl, un token par rôle)
  src/
    app.js                  helmet, cors(CLIENT_URL), morgan, json, limites, routes, notFound + errorHandler
    config/db.js            connexion MongoDB
    models/                 User, Car, Booking, Complaint, Review   (PascalCase, singulier)
    controllers/            auth, car, booking, complaint, review, admin, upload   (xxx.controller.js)
    routes/                 auth, car, booking, complaint, review, admin, upload   (xxx.routes.js)
    middleware/auth.js      protect, requireRole(...roles), adminOnly
    middleware/error.js     notFound (404), errorHandler (dernier filet)
    utils/validate.js       isValidId, dates en jours UTC, validation des URL d'images
    utils/catalogue.js      filtre du catalogue public (voiture approuvée, agence non suspendue)
    utils/uploads.js        vérification du format des photos, stockage local ou Cloudinary, nettoyage
frontend/src/
  main.jsx, App.jsx         BrowserRouter ; App ne contient que les <Routes>
  lib/api.js                apiRequest, createReview, deleteReview, session (seul fetch, seul localStorage)
  AuthContext.js, ThemeContext.js
  hooks/                    useAuth, useFetch (chargement + erreur), useToggle
  styles.js                 classes Tailwind partagées
  components/ProtectedRoute.jsx   accès par rôle (interface seulement : le serveur vérifie aussi)
  components/forms/         formulaires : état, validation, erreurs ; l'appel API se fait dans la page
  components/ui/            Button, Input, Select, Badge, Card, Chips, Modal, Stars
  components/layout/        Header, Footer, AppLayout, AnimatedBackground, Logo
  components/               CarCard, ReviewList, FilterBar, StatCard, RevenueChart, sections de l'accueil
  pages/                    une page par route (suffixe Page)
```

## Les ressources

| Ressource | Modèle | Route | Contrôleur | Pages / composants |
|---|---|---|---|---|
| Comptes | `User` | `/api/auth` | `auth.controller.js` | `LoginPage`, `SignupPage`, `LoginForm`, `SignupForm` |
| Voitures | `Car` | `/api/cars`, `/api/uploads` | `car.controller.js`, `upload.controller.js` | `HomePage`, `CarDetailPage`, `AgencyCarsPage`, `CarCard`, `CarForm`, `PhotoPicker` |
| Réservations | `Booking` | `/api/bookings` | `booking.controller.js` | `CarDetailPage` (`BookingForm`), `MyBookingsPage`, `AgencyBookingsPage` |
| Réclamations | `Complaint` | `/api/complaints` | `complaint.controller.js` | `MyBookingsPage` (`ComplaintForm`), `DashboardPage` (`ReplyForm`) |
| Avis | `Review` | `/api/reviews` | `review.controller.js` | `MyBookingsPage` (`ReviewForm`), `CarDetailPage` (`ReviewList`), `CarCard` (`Stars`), `DashboardPage` |
| Administration | tous | `/api/admin` | `admin.controller.js` | `DashboardPage` |

Le schéma détaillé (champs, types, relations, diagramme) est dans `PROJET.md`, section 5.

## Règles suivies partout

- **Rôle vérifié dans la route, propriété vérifiée dans le contrôleur.** Chaque requête d'un client ou d'une agence filtre par `req.user.id`. La ressource d'un autre répond 404. 401 = pas connecté, 403 = mauvais rôle.
- **Chaque fonction de contrôleur a son `try/catch`** et répond `{ message: "Erreur serveur." }` en cas de problème inattendu. `middleware/error.js` attrape le reste (JSON mal formé, route inconnue).
- **Réponses enveloppées** : `{ car }`, `{ cars }`, `{ review }`, `{ reviews, moyenne, nombre }`. Erreurs : `{ message }`, toujours en français.
- **Champs en liste blanche** : un client ne choisit jamais `owner`, `client`, `statut` ni `car` (pour un avis). Le serveur les déduit du compte connecté et de la réservation.
- **Formulaire / page** : le formulaire gère ses champs, ses erreurs par champ, `serverError` et `submitting`. La page fait l'appel API, met à jour la liste localement et affiche le message de confirmation.
- **Tailwind** : classes écrites en entier, classes partagées dans `styles.js`, thème clair et sombre via la classe `dark`.

## Stockage des photos

`utils/uploads.js` est le seul fichier qui sait où vont les photos :

- sans `CLOUDINARY_URL` : dossier `backend/uploads/cars/`, servi en lecture seule sur `/uploads` ;
- avec `CLOUDINARY_URL` : envoi signé vers Cloudinary, dossier `rentcar/cars`.

Dans les deux cas, le contrôleur reçoit une URL à enregistrer dans `Car.images`. La vérification du format (premiers octets), les limites (5 Mo, 6 photos) et le nettoyage des photos inutilisées sont identiques.

Les photos de profil vont dans `uploads/avatars/` (publiques). Les pièces d'identité vont dans `private-uploads/pieces/` : ce dossier n'est **pas** servi par Express, la route `GET /api/users/:id/piece` (propriétaire ou admin) le lit et répond avec `Cache-Control: no-store`.

## Espaces connectés (tableaux de bord)

- **Mise en page** : `App.jsx` place toutes les pages connectées sous `<ProtectedRoute><DashboardLayout/></ProtectedRoute>`, puis un groupe de routes par rôle (`<ProtectedRoute role="agence">`). `DashboardLayout` affiche la barre latérale (`lib/navigation.js` liste les liens de chaque rôle), la barre du haut (thème, cloche, menu du compte) et la page dans un `<Suspense>` (pages chargées avec `React.lazy`).
- **Listes paginées** : côté serveur, `utils/paginate.js` lit `page`, `limit`, `sort` (liste blanche de champs) et `q` (recherche échappée). Côté client, le hook `useListe` garde ces paramètres dans l'URL : un lien de notification ou une tuile ouvre la liste déjà filtrée, et le bouton « précédent » du navigateur fonctionne. `DataTable` affiche les colonnes, le tri, le squelette, l'état vide et l'erreur.
- **Effets secondaires** : après une action (réservation, décision de l'agence, modération…), le contrôleur appelle `notifier()` (collection `notifications`) et `journaliser()` (collection `activitylogs`). Les deux attrapent leurs propres erreurs : ils ne font jamais échouer l'action principale.
- **Documents** : `utils/documents.js` produit le reçu PDF (pdfkit + QR code) et les exports CSV / PDF. Le front les télécharge avec `telecharger()` de `lib/api.js` (un simple lien n'enverrait pas le token).
- **Chiffres des tableaux de bord** : `utils/stats.js` calcule les séries mensuelles (demandes, locations, revenu, inscriptions) avec des agrégations MongoDB. Le revenu d'une location compte dans le mois de son départ.
