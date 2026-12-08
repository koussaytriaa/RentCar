import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.routes.js";
import carRoutes from "./routes/car.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import complaintRoutes from "./routes/complaint.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import userRoutes from "./routes/user.routes.js";
import favoriteRoutes from "./routes/favorite.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import verificationRoutes from "./routes/verification.routes.js";
import { UPLOADS_DIR } from "./utils/uploads.js";
import { notFound, errorHandler } from "./middleware/error.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));
app.use(express.json({ limit: "100kb" }));
// Express 5 laisse req.body à undefined sans corps JSON : un objet vide évite un 500
// dans les contrôleurs (ils répondent alors 400 avec le bon message).
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

// 20 tentatives de connexion / inscription par IP toutes les 15 minutes.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Trop de tentatives. Réessayez dans quelques minutes." },
});

// 60 envois de photos par IP toutes les 15 minutes (le disque n'est pas illimité).
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Trop d'envois de photos. Réessayez dans quelques minutes." },
});

// 60 vérifications de reçu (QR code) par IP toutes les 15 minutes : la page est publique.
const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Trop de vérifications. Réessayez dans quelques minutes.",
});

app.get("/", (req, res) => res.json({ message: "API RentCar opérationnelle" }));

// Photos téléversées par les agences, en lecture seule. Le Content-Type vient de
// l'extension choisie par le serveur (nosniff via helmet). helmet bloque par défaut
// l'affichage depuis une autre origine : le frontend (autre port) doit pouvoir les charger.
app.use(
  "/uploads",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static(UPLOADS_DIR, { index: false, dotfiles: "deny", maxAge: "30d", immutable: true })
);

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/cars", carRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/users", userRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/uploads", uploadLimiter, uploadRoutes);
app.use("/api/recus", verificationLimiter, verificationRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
