// Carte d'identité nationale tunisienne : exactement 8 chiffres.
export const CIN_REGEX = /^\d{8}$/;

// Registre de commerce (RNE) ou matricule fiscal : format souple, 6 à 20 caractères
// (lettres, chiffres, "/" et "-"), par ex. "1234567A" ou "1234567/A/M/000".
export const REGISTRE_REGEX = /^[A-Za-z0-9/-]{6,20}$/;

// "12345678" → "12****78" : affiché à tout autre que le titulaire et l'administrateur.
export const masquerCin = (cin) => (cin ? `${cin.slice(0, 2)}****${cin.slice(-2)}` : "");
