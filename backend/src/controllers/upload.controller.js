import multer from "multer";
import { formatPhoto, enregistrerPhoto } from "../utils/uploads.js";

const MAX_PHOTOS = 6;
const MAX_OCTETS = 5 * 1024 * 1024;

// Fichiers gardés en mémoire le temps de vérifier leur format, puis écrits sur disque.
const recevoir = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_OCTETS, files: MAX_PHOTOS },
}).array("photos", MAX_PHOTOS);

const ERREURS_ENVOI = {
  LIMIT_FILE_SIZE: "Chaque photo doit faire 5 Mo au maximum.",
  LIMIT_FILE_COUNT: `${MAX_PHOTOS} photos maximum par envoi.`,
  LIMIT_UNEXPECTED_FILE: `${MAX_PHOTOS} photos maximum, envoyées dans le champ « photos ».`,
};

// POST /api/uploads/cars  (multipart, champ "photos", 1 à 6 fichiers)
// Renvoie les chemins à placer dans `images` lors de la création ou de la modification.
export const uploadCarPhotos = (req, res) => {
  recevoir(req, res, async (err) => {
    if (err) {
      if (!(err instanceof multer.MulterError)) console.error(err);
      return res.status(400).json({ message: ERREURS_ENVOI[err.code] || "Envoi des photos invalide." });
    }
    try {
      const fichiers = req.files || [];
      if (fichiers.length === 0) return res.status(400).json({ message: "Aucune photo reçue." });

      const formats = fichiers.map((f) => formatPhoto(f.buffer));
      if (formats.includes(null))
        return res.status(400).json({ message: "Formats acceptés : JPEG, PNG ou WebP." });

      const urls = [];
      for (const [i, f] of fichiers.entries()) urls.push(await enregistrerPhoto(f.buffer, formats[i]));
      res.status(201).json({ urls });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Erreur serveur." });
    }
  });
};
