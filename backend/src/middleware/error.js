// Route inconnue → 404 avec le chemin demandé.
export const notFound = (req, res) =>
  res.status(404).json({ message: `Route introuvable : ${req.originalUrl}` });

// Dernier filet de sécurité : les contrôleurs gèrent déjà leurs erreurs avec try/catch,
// ce gestionnaire attrape le reste (JSON mal formé, erreurs Mongoose oubliées...).
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ message: "Corps de requête JSON invalide." });
  if (err.type === "entity.too.large")
    return res.status(413).json({ message: "Requête trop volumineuse." });
  if (err.code === 11000) return res.status(409).json({ message: "Valeur déjà utilisée." });
  if (err.name === "ValidationError" || err.name === "CastError")
    return res.status(400).json({ message: "Données invalides." });

  console.error(err);
  const status = err.status && err.status < 500 ? err.status : 500;
  res.status(status).json({ message: status === 500 ? "Erreur serveur." : err.message });
};
