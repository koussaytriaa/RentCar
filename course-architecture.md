# Required architecture (from the course PDFs)

Sources read: Chapitre 4 (Node/Express/MongoDB), TP2 TuniShop + its correction, TP3 (auth backend), TP4 (courses CRUD).
The two TP3 files are byte-identical, and so are the two TP4 files, so there are 5 distinct documents.

**The final target is the TP4 architecture.** TP4 is the latest and builds on TP3, which builds on TP1/TP2. Where the documents disagree, TP4 wins (see "Inconsistencies" at the end).

---

## 1. Tech stack

| Layer | Tools |
|---|---|
| Frontend | React (Vite, `npm create vite@latest <name> -- --template react`), Tailwind CSS v4 via `@tailwindcss/vite`, `react-router-dom`, native `fetch` (no axios) |
| Backend | Node.js, Express 5, Mongoose, `cors`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `helmet`, `morgan` (your tp1), `nodemon` (dev) |
| Database | MongoDB (local Community Server on `mongodb://127.0.0.1:27017/<db>` or Atlas) |
| Testing | Postman (with an Environment: `baseUrl`, `tokenUser`, `tokenAdmin`, `<resource>Id`), MongoDB Compass |
| Ports | Frontend 5173, backend **5000** |

Run with two terminals: `backend` → `npm run dev` (or `node server.js`), `frontend` → `npm run dev`.

---

## 2. Folder structure (final, TP4 style)

```
projet/
├── backend/
│   ├── server.js                 # loads .env, connects MongoDB, THEN app.listen()
│   ├── .env                      # PORT, MONGO_URI, CLIENT_URL, JWT_SECRET, JWT_EXPIRES_IN, ALLOW_ADMIN_SIGNUP
│   ├── .gitignore                # node_modules, .env
│   ├── package.json              # "type": "module", scripts start/dev
│   └── src/
│       ├── app.js                # express app: cors, json, routes mounted, 404 + error handler
│       ├── models/
│       │   ├── User.js           # PascalCase, singular
│       │   └── Course.js
│       ├── controllers/
│       │   ├── auth.controller.js
│       │   └── course.controller.js
│       ├── middleware/
│       │   └── auth.js           # protect, adminOnly
│       └── routes/
│           ├── auth.routes.js    # (name inferred; TP4 only shows course.routes.js)
│           └── course.routes.js
└── frontend/
    ├── index.html
    ├── vite.config.js            # react() + tailwindcss() plugins
    └── src/
        ├── main.jsx              # createRoot, StrictMode, BrowserRouter
        ├── index.css             # @import "tailwindcss"; @custom-variant dark; @theme animations
        ├── App.jsx               # <Routes> only (TP3/4) or state orchestrator (TP2)
        ├── lib/api.js            # apiRequest + saveSession/getStoredUser/clearSession/logout (your tp1; TP4 puts it at src/api.js)
        ├── styles.js             # shared Tailwind class strings (btn, champ, ...)
        ├── <Name>Context.js      # createContext (e.g. ThemeContext.js)
        ├── data/                 # static data (produits.js)
        ├── hooks/                # custom hooks: useToggle.js
        ├── components/           # reusable UI: LoginForm, SignupForm, Button, AnimatedBackground, ProtectedRoute, CarteProduit...
        └── pages/                # one per route: LoginPage, SignupPage, HomePage, CoursesPage, DashboardPage
```

Request flow the professor wants you to memorize:
**Page React → Route → Middleware (protect) → Controller → Model → MongoDB**
"The route receives, the middleware guards, the controller thinks, the model talks to the database."

---

## 3. Naming conventions

- Backend files: `models/Xxx.js` (PascalCase singular), `controllers/xxx.controller.js`, `routes/xxx.routes.js`, `middleware/auth.js`.
- Mongoose model names singular PascalCase (`"User"`, `"Course"`); the collection becomes plural lowercase (`users`, `courses`).
- API under `/api/<plural resource>`: `/api/auth/signup`, `/api/auth/login`, `/api/courses`, `/api/courses/:id`.
- Frontend: components and pages in PascalCase `.jsx`; pages end in `Page`; hooks `useXxx.js`; context `XxxContext.js`.
- Field names, URLs and UI text are in **French** in the course: `nom`, `titre`, `niveau`, `description`, routes `/login`, `/inscription`, `/accueil`, `/cours`, `/dashboard`.
- JSON responses always wrap the data in a named key: `{ user }`, `{ token, user }`, `{ courses }`, `{ course }`, `{ message }`.
- Error responses use the key `message` (the frontend shows it as is).

---

## 4. Backend patterns

### package.json
```json
{
  "type": "module",
  "main": "server.js",
  "scripts": { "start": "node server.js", "dev": "nodemon server.js" }
}
```
`npm install express mongoose cors dotenv bcryptjs jsonwebtoken` and `npm install -D nodemon`.

### .env
```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/projet1
CLIENT_URL=http://localhost:5173
JWT_SECRET=<long random string, 32+ chars>
JWT_EXPIRES_IN=7d
ALLOW_ADMIN_SIGNUP=true
```
Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

### server.js (start only after the DB connects)
```js
import "dotenv/config";
import mongoose from "mongoose";
import app from "./src/app.js";

const PORT = process.env.PORT || 5000;

try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connecté");
  app.listen(PORT, () => console.log(`API démarrée sur http://localhost:${PORT}`));
} catch (err) {
  console.error("Erreur MongoDB :", err.message);
  process.exit(1);
}
```

### src/app.js
```js
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";
import courseRoutes from "./routes/course.routes.js";

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/courses", courseRoutes);

// 404 for unknown routes (TP4 troubleshooting shows "Route introuvable : /api/courses")
app.use((req, res) => res.status(404).json({ message: `Route introuvable : ${req.originalUrl}` }));

export default app;
```
(Chapter 4 also adds `helmet()` and a central error handler mapping `ValidationError`/`CastError` to 400 and anything else to 500. Optional, but a nice touch.)

### Model (models/User.js, models/Course.js)
```js
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },           // always the bcrypt hash
    role: { type: String, enum: ["user", "admin"], default: "user" },
  },
  { timestamps: true }
);
export default mongoose.models.User || mongoose.model("User", userSchema);
```
```js
const courseSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    niveau: { type: String, enum: ["Débutant", "Intermédiaire", "Avancé"], default: "Débutant" },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);
export default mongoose.models.Course || mongoose.model("Course", courseSchema);
```
Pattern for any resource you own: an `owner` ObjectId ref to `User`, `timestamps: true`, `enum` for fixed choices.

### Auth controller (controllers/auth.controller.js)
```js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const makeToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

const publicUser = (u) => ({ id: u._id, nom: u.nom, email: u.email, role: u.role });

export const signup = async (req, res) => {
  try {
    const { nom, email, password, role } = req.body;
    if (!nom || !email || !password)
      return res.status(400).json({ message: "Tous les champs sont obligatoires." });
    if (role === "admin" && process.env.ALLOW_ADMIN_SIGNUP !== "true")
      return res.status(403).json({ message: "L'inscription admin est désactivée." });
    if (await User.findOne({ email: email.toLowerCase() }))
      return res.status(409).json({ message: "Cet e-mail est déjà utilisé." });

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ nom, email, password: hash, role: role === "admin" ? "admin" : "user" });
    res.status(201).json({ token: makeToken(user), user: publicUser(user) });
  } catch {
    res.status(500).json({ message: "Erreur serveur." });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: "E-mail ou mot de passe incorrect." });
    res.json({ token: makeToken(user), user: publicUser(user) });
  } catch {
    res.status(500).json({ message: "Erreur serveur." });
  }
};
```
Rules: never return `password` (even hashed); same message for unknown email and wrong password; every controller wrapped in try/catch → 500 "Erreur serveur.".

### Middleware (middleware/auth.js)
```js
import jwt from "jsonwebtoken";

export const protect = (req, res, next) => {
  const token = (req.headers.authorization || "").split(" ")[1]; // "Bearer <token>"
  if (!token) return res.status(401).json({ message: "Non autorisé : token manquant." });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { id, role }
    next();
  } catch {
    res.status(401).json({ message: "Token invalide ou expiré." });
  }
};

export const adminOnly = (req, res, next) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ message: "Accès réservé aux administrateurs." });
  next();
};
```
401 = no or bad token ("who are you?"); 403 = valid token, wrong role ("not for you").

### CRUD controller (controllers/course.controller.js)
Five exported async functions: `getCourses`, `getCourse`, `createCourse`, `updateCourse`, `deleteCourse`.
```js
import mongoose from "mongoose";
import Course from "../models/Course.js";

const NIVEAUX = ["Débutant", "Intermédiaire", "Avancé"];

export const getCourses = async (req, res) => {
  try {
    const courses = await Course.find({ owner: req.user.id }).sort({ createdAt: -1 });
    res.json({ courses });
  } catch { res.status(500).json({ message: "Erreur serveur." }); }
};

export const getCourse = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: "Identifiant invalide." });
    const course = await Course.findOne({ _id: req.params.id, owner: req.user.id });
    if (!course) return res.status(404).json({ message: "Cours introuvable." });
    res.json({ course });
  } catch { res.status(500).json({ message: "Erreur serveur." }); }
};

export const createCourse = async (req, res) => {
  try {
    const { titre, description, niveau } = req.body;
    if (!titre || !titre.trim()) return res.status(400).json({ message: "Le titre est obligatoire." });
    if (niveau && !NIVEAUX.includes(niveau)) return res.status(400).json({ message: "Niveau invalide." });
    const course = await Course.create({ titre, description, niveau, owner: req.user.id });
    res.status(201).json({ course });
  } catch { res.status(500).json({ message: "Erreur serveur." }); }
};

export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const { titre, description, niveau } = req.body;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Identifiant invalide." });
    if (!titre || !titre.trim()) return res.status(400).json({ message: "Le titre est obligatoire." });
    if (niveau && !NIVEAUX.includes(niveau)) return res.status(400).json({ message: "Niveau invalide." });
    const maj = { titre, description: description || "" };
    if (niveau) maj.niveau = niveau;
    const course = await Course.findOneAndUpdate({ _id: id, owner: req.user.id }, maj,
      { new: true, runValidators: true });
    if (!course) return res.status(404).json({ message: "Cours introuvable." });
    res.json({ course });
  } catch { res.status(500).json({ message: "Erreur serveur." }); }
};

export const deleteCourse = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: "Identifiant invalide." });
    const course = await Course.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!course) return res.status(404).json({ message: "Cours introuvable." });
    res.json({ message: "Cours supprimé." });
  } catch { res.status(500).json({ message: "Erreur serveur." }); }
};
```
Key rule: **every query filters by `owner: req.user.id`**. Someone else's document is answered with 404 (not 403).
Bonus idea from TP4: an admin sees everything with `req.user.role === "admin" ? {} : { owner: req.user.id }`.

### Routes (routes/course.routes.js, routes/auth.routes.js)
```js
import express from "express";
import { protect } from "../middleware/auth.js";
import { getCourses, getCourse, createCourse, updateCourse, deleteCourse } from "../controllers/course.controller.js";

const router = express.Router();
router.use(protect);                 // BEFORE the routes: protects all of them
router.get("/", getCourses);
router.get("/:id", getCourse);
router.post("/", createCourse);
router.put("/:id", updateCourse);
router.delete("/:id", deleteCourse);
export default router;
```
```js
// routes/auth.routes.js
import express from "express";
import { signup, login } from "../controllers/auth.controller.js";
const router = express.Router();
router.post("/signup", signup);
router.post("/login", login);
export default router;
```
Admin-only routes: `router.get("/", protect, adminOnly, handler)`.

### Status codes used
200 read/update, 201 create, 204 or 200+message delete (TP4 uses 200 `{ message }`), 400 bad input / bad id, 401 not authenticated, 403 forbidden role, 404 not found, 409 duplicate, 500 server error.

---

## 5. Frontend patterns

### Setup
```
npm create vite@latest frontend -- --template react
npm install tailwindcss @tailwindcss/vite react-router-dom
```
Delete `src/App.css` and `src/assets`.
```js
// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({ plugins: [react(), tailwindcss()] });
```
```css
/* src/index.css */
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));   /* dark mode via the "dark" class */
@theme {
  --animate-flotte: flotte 3s ease-in-out infinite;
  @keyframes flotte { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-14px) } }
}
```
```jsx
// src/main.jsx (BrowserRouter inferred: App uses <Routes>)
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>
);
```

### lib/api.js (matches your tp1)
The only file that calls `fetch` and touches `localStorage`. It reads the token itself, so pages never pass it around.
```js
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export async function apiRequest(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(API_URL + path, {
    method,
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(result.message || "Erreur serveur.");
  return result;
}

export function saveSession({ token, user }) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}
export const getStoredUser = () => JSON.parse(localStorage.getItem("user") || "null");
export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}
export function logout(navigate) {
  clearSession();
  navigate("/login", { replace: true });
}
```
Usage: `await apiRequest("/courses")`, `await apiRequest(`/courses/${id}`, { method: "PUT", body: form })`.
TP4's printed pages call the same helper as `api("/courses", { token })` from `src/api.js`. It's the same idea with a different name and location, so keep yours and just adapt the calls when you copy TP4 code.

### components/ProtectedRoute.jsx
Your tp1 version only checks the session. TP4's `App.jsx` also passes `role="admin"` for `/dashboard`, so add the role check:
```jsx
import { Navigate } from "react-router-dom";
import { getStoredUser } from "../lib/api";

export default function ProtectedRoute({ children, role }) {
  const user = getStoredUser();
  if (!localStorage.getItem("token") || !user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/accueil" replace />;
  return children;
}
```
Put it in `components/` (TP4 and your cleanup list), not inline in `App.jsx` like tp1.

### App.jsx (routing only)
```jsx
<Routes>
  <Route path="/login" element={<LoginPage />} />
  <Route path="/inscription" element={<SignupPage />} />
  <Route path="/accueil" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
  <Route path="/cours" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />
  <Route path="/dashboard" element={<ProtectedRoute role="admin"><DashboardPage /></ProtectedRoute>} />
  <Route path="*" element={<Navigate to="/login" replace />} />
</Routes>
```

### Page / Form split (TP3, same in your tp1)
- tp1 form state: `data`, `errors` (per field, from a `validate(data)` returning `{ field: "message" }`, shown under each `<Input error=...>`), `serverError`, `submitting`.
- `components/LoginForm.jsx` handles the inputs, client-side validation, and states `serverError` + `loading`. It receives an `onSubmit` prop and calls `await onSubmit(data)` inside try/catch. On error it does `setServerError(err.message)` and `setLoading(false)`, and shows the error in `text-rose-300` above the button. The button is disabled while loading, with the text "Connexion…" or "Création…".
- `pages/LoginPage.jsx` owns the API call (`handleLogin`), stores the session, and navigates:
```js
localStorage.setItem("user", JSON.stringify(json.user));
localStorage.setItem("token", json.token);
navigate(json.user.role === "admin" ? "/dashboard" : "/accueil");
```
- Logout: `localStorage.removeItem("user")`, `removeItem("token")`, then `navigate("/login")`.

### CRUD page pattern (CoursesPage.jsx)
- States: `items`, `form` (one object, reset to a `vide` constant), `editId` (null means add mode), `error`, `loading`.
- `load()` does READ in try/catch/finally and is called in `useEffect(() => { load(); }, [])`.
- `handleSubmit` does PUT if `editId`, else POST, then resets the form and calls `load()` again.
- `startEdit(item)` fills the form and scrolls to the top. `cancelEdit()` resets it. `remove(id)` does `confirm()` → DELETE → `load()`.
- Controlled inputs: `value={form.x}` with `onChange={(e) => setForm({ ...form, x: e.target.value })}`.
- Constants at the top of the file: option lists (`NIVEAUX`), a badge color map, shared class strings (`field`, `titre`).

### Hooks the professor expects to see (TP2)
| Hook | Typical use |
|---|---|
| useState | search text, selected category, form object, loading, error |
| useReducer | cart-like lists with actions `ajouter` / `retirer` / `vider` (pure reducer above the component, never mutate, use map/filter/spread) |
| useMemo | derived totals (`reduce`) with `[deps]` |
| useEffect | only for syncing with the outside: focus, timers (with cleanup `return () => clearTimeout(id)`), `document.title`, localStorage, fetching |
| useRef | DOM reference (focus the search input) |
| useContext + createContext | theme/dark mode without prop drilling (`ThemeContext.Provider value={{ sombre, basculer }}`) |
| Custom hook | `hooks/useToggle.js` returns `[valeur, basculer]` |

Rules stressed in the correction: derived data (filtered lists, totals) is computed, not stored in state; `key={item.id}`, never the index; `onClick={fn}` not `onClick={fn()}`; checkbox uses `checked`, not `value`; `onSubmit` goes on `<form>` with `e.preventDefault()`; default prop values via destructuring (`categorie = "Divers"`); spread props `{...p}`.

### Tailwind usage
- Classes are written in full inside `className` (never built from fragments, or Tailwind won't generate them).
- Reused class strings live in `styles.js` (`btn`, `btnSecondaire`, `btnEntete`, `champ`) or as constants at the top of a page.
- Long class strings are split with `"..." + "..."`.
- Conditional classes use template literals: `` `... ${cond ? "a" : "b"}` ``.
- Dark mode: the `dark` class on the root div, and `dark:` variants.
- Theme in TP3/TP4: dark glass cards (`bg-slate-900/70 backdrop-blur-xl rounded-2xl border border-teal-200/10`), teal/sky gradients (`bg-gradient-to-r from-teal-300 to-sky-300`), errors in `text-rose-300`, and an `AnimatedBackground` component behind each page. TP2 used a violet/blue/pink light theme.

---

## 6. Reusable skeleton for a new project

Replace `Course` with your own resource (e.g. `Product`, `Book`, `Event`), and keep everything else.

```
backend/
  server.js, .env, .env.example, package.json ("type":"module")
  src/app.js, src/config/db.js
  src/models/User.js, src/models/<Resource>.js          (owner ref User, timestamps, enums)
  src/controllers/auth.controller.js                     (signup/login + JWT, role)
  src/controllers/<resource>.controller.js               (getAll, getOne, create, update, delete, owner filter)
  src/middleware/auth.js                                 (protect, adminOnly)
  src/routes/auth.routes.js                              (/api/auth)
  src/routes/<resource>.routes.js                        (/api/<resources>, router.use(protect))
  [optional] src/routes/admin.routes.js                  (protect + adminOnly, for the dashboard)
frontend/src/
  main.jsx, index.css, App.jsx, lib/api.js, styles.js   (+ .env.example with VITE_API_URL)
  components/LoginForm.jsx, SignupForm.jsx, ProtectedRoute.jsx, AnimatedBackground.jsx, Button.jsx, <Item>Card.jsx
  hooks/useToggle.js (+ any other custom hook)
  <Theme>Context.js
  pages/LoginPage.jsx, SignupPage.jsx, HomePage.jsx, <Resources>Page.jsx, DashboardPage.jsx
```
Deliverables the course asks for: Postman screenshots for every test (normal and error cases), Compass screenshots of the collections, page screenshots, and the `backend` and `frontend` folders without `node_modules`.

---

## 7. Inconsistencies between the documents (TP4 choice used above)

| Topic | Chapter 4 | TP3 | TP4 (used) |
|---|---|---|---|
| Module system | ES modules (`import`) | CommonJS (`require`, `module.exports`, `exports.signup`) | ES modules (`export const`, `export default`) |
| Layout | `server.js` + `app.js` at root | `server.js` + `models/controllers/routes` at root | `server.js` at root, everything else in `src/`, with `app.js` |
| File names | `routes/users.js` | `authController.js`, `routes/auth.js` | `auth.controller.js`, `course.controller.js`, `course.routes.js` |
| Auth URLs | `/api/users/login` | `/api/signup`, `/api/login` | `/api/auth/signup`, `/api/auth/login` |
| Hashing lib | `bcrypt` | `bcryptjs` | `bcryptjs` |
| Port | 3000 | 5000 | 5000 |
| CORS env var | `CORS_ORIGIN` | none (`cors()` open) | `CLIENT_URL` |
| JWT expiry | `1h` | no JWT | `JWT_EXPIRES_IN=7d` |
| Error JSON key | `{ erreur }` | `{ message }` | `{ message }` |
| Async errors | `ah()` wrapper + central error middleware | try/catch per controller | try/catch per controller |
| Tailwind gradient class | n/a | n/a (`bg-slate…`) | `bg-gradient-to-r` (TP2 uses the v4 name `bg-linear-to-r`; both work in v4) |

## 8. Your tp1 project vs TP4 (and what we'll use)

Your tp1 write-up (ARCHITECTURE.md) is the same app as TP3/TP4, already built. It uses Express 5, React 19, React Router 7, `helmet` and `morgan`.

| Topic | tp1 (yours) | TP4 doc | We'll use |
|---|---|---|---|
| Backend layout | `routes/ controllers/ models/ middleware/` at backend root, `app.js` inside `src/routes/`, `src/config/db.js` | everything in `src/`, `src/app.js` | TP4 layout **plus** your `src/config/db.js` |
| Route file names | `routes/auth.js`, `routes/courses.js` | `course.routes.js` | `auth.routes.js`, `<resource>.routes.js` |
| Router style | `router.route("/").get().post()` | one line per verb | either; `router.route()` is fine |
| Auth URLs | `/api/signup`, `/api/login` | `/api/auth/signup`, `/api/auth/login` | `/api/auth/...` (what TP4's Postman tests expect) |
| Id check | `mongoose.Types.ObjectId.isValid` | `mongoose.isValidObjectId` | `mongoose.isValidObjectId` (stricter) |
| Validation | `validateXInput(body)` returns error string or null | inline checks | your `validateXInput` helper (cleaner, same messages) |
| Update | `findOneAndUpdate(filter, { $set: updates }, { new: true, runValidators: true })` with whitelisted fields | same without `$set` | yours |
| Errors | try/catch in every controller | try/catch in every controller | keep try/catch (it's what the TP asks for) + a 404 `notFound` in `app.js`. A central `errorHandler` is a fine extra |
| Middlewares | helmet, cors (falls back to `*`), morgan, json | cors(CLIENT_URL), json | helmet, cors(CLIENT_URL, no fallback), morgan, json |
| `.env` | same 6 variables, DB `projet1DB` | same 6 variables | same |
| Frontend API helper | `src/lib/api.js` → `apiRequest` + session helpers | `src/api.js` → `api(path, { token })` | `lib/api.js` (yours) |
| ProtectedRoute | inline in `App.jsx`, no role | separate component, `role` prop | separate component with `role` |
| Frontend routes | `/courses` | `/cours`, `/accueil`, `/dashboard` | French routes, like TP4 |
| Components | `Button`, `Input`, forms, `AnimatedBackground` | same + `ProtectedRoute` | yours + optional `ui/`, `layout/`, `forms/` subfolders |
| CRUD page | `editingId`, `saving`, `active` flag in `useEffect`, delete updates list locally with `filter` | `editId`, reloads with `load()` after each action | yours (better), it's the same pattern |
| Dashboard / `adminOnly` | exists but unused | `/dashboard` for admins | use it: an admin route + `DashboardPage` |

Your own cleanup list (section 5 of your file) is right, and the new project will apply it from the start: one API call per form (in the page), one `logout()` helper, one load function, all messages in French, `lang="fr"` and a real `<title>`, a frontend `.env.example` with `VITE_API_URL`, no stray root `package.json`.

## 9. Still missing
- `DashboardPage.jsx` and TP4 step 7 (theme for `Button` / `AnimatedBackground`) aren't printed anywhere; we'll write our own.
