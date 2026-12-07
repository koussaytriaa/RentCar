import "dotenv/config";
import app from "./src/app.js";
import connectDB from "./src/config/db.js";
import { nettoyerPhotosOrphelines } from "./src/utils/uploads.js";

const PORT = process.env.PORT || 5000;

// Démarrage refusé si une variable indispensable manque.
for (const key of ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"]) {
  if (!process.env[key]) {
    console.error(`Variable d'environnement manquante : ${key}`);
    process.exit(1);
  }
}

// Le serveur n'écoute qu'une fois MongoDB connecté.
await connectDB();
// Express 5 transmet les erreurs d'écoute (port déjà pris...) au callback.
app.listen(PORT, (err) => {
  if (err) {
    console.error(`Impossible de démarrer l'API sur le port ${PORT} : ${err.message}`);
    process.exit(1);
  }
  console.log(`API démarrée sur http://localhost:${PORT}`);
});

// Photos orphelines : un passage au démarrage, puis toutes les 6 heures.
const balayerPhotos = () =>
  nettoyerPhotosOrphelines()
    .then((n) => n && console.log(`Photos jamais utilisées supprimées : ${n}.`))
    .catch((err) => console.error("Nettoyage des photos :", err.message));
balayerPhotos();
setInterval(balayerPhotos, 6 * 60 * 60 * 1000).unref();
