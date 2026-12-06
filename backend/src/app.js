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

app.get("/", (req, res) => res.json({ message: "API RentCar opérationnelle" }));

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/cars", carRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
