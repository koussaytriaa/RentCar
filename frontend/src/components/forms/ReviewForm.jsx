import { useState } from "react";
import { Star } from "lucide-react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { messageErreur } from "../../styles";

const MAX_COMMENTAIRE = 500;
const LIBELLES = ["Très décevant", "Décevant", "Correct", "Bien", "Excellent"];

// Collecte la note (1 à 5) et le commentaire ; la page fait l'appel API via onSubmit.
// Les étoiles sont de vrais boutons radio : flèches du clavier, lecteurs d'écran.
export default function ReviewForm({ onSubmit, onCancel }) {
  const [data, setData] = useState({ note: 0, commentaire: "" });
  const [errors, setErrors] = useState({});
  const [survol, setSurvol] = useState(0);
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate({ note, commentaire }) {
    const e = {};
    if (note < 1 || note > 5) e.note = "Choisissez une note de 1 à 5 étoiles.";
    if (commentaire.trim().length > MAX_COMMENTAIRE) e.commentaire = `${MAX_COMMENTAIRE} caractères maximum.`;
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length) return;
    setServerError("");
    setSubmitting(true);
    try {
      await onSubmit({ note: data.note, commentaire: data.commentaire.trim() });
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  const affichee = survol || data.note;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <fieldset aria-describedby={errors.note ? "note-erreur" : undefined}>
        <legend className="mb-2 text-sm font-medium text-ink/90">Votre note</legend>
        <div className="flex items-center gap-3">
          <div className="flex" onMouseLeave={() => setSurvol(0)}>
            {LIBELLES.map((libelle, i) => {
              const valeur = i + 1;
              return (
                <label
                  key={valeur}
                  className="cursor-pointer rounded-lg p-1 has-focus-visible:ring-2 has-focus-visible:ring-accent"
                  onMouseEnter={() => setSurvol(valeur)}
                >
                  <input
                    type="radio"
                    name="note"
                    value={valeur}
                    checked={data.note === valeur}
                    onChange={() => {
                      setData({ ...data, note: valeur });
                      if (errors.note) setErrors({ ...errors, note: "" });
                    }}
                    className="sr-only"
                  />
                  <span className="sr-only">{`${valeur} sur 5 : ${libelle}`}</span>
                  <Star
                    aria-hidden="true"
                    className={`size-8 transition-colors duration-100 ${
                      valeur <= affichee ? "fill-accent text-accent" : "fill-transparent text-ink/30"
                    }`}
                  />
                </label>
              );
            })}
          </div>
          <span aria-hidden="true" className="text-sm text-muted">
            {affichee ? LIBELLES[affichee - 1] : "Choisissez de 1 à 5 étoiles"}
          </span>
        </div>
        {errors.note && (
          <p id="note-erreur" className="mt-1.5 text-sm text-danger">
            {errors.note}
          </p>
        )}
      </fieldset>

      <Input
        as="textarea"
        label="Commentaire (facultatif)"
        rows={4}
        maxLength={MAX_COMMENTAIRE}
        value={data.commentaire}
        onChange={(e) => {
          setData({ ...data, commentaire: e.target.value });
          if (errors.commentaire) setErrors({ ...errors, commentaire: "" });
        }}
        error={errors.commentaire}
        hint={`${data.commentaire.trim().length} / ${MAX_COMMENTAIRE}. Votre nom et votre avis seront visibles sur la page de la voiture.`}
      />

      {serverError && (
        <p role="alert" className={messageErreur}>
          {serverError}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" loading={submitting}>
          Publier mon avis
        </Button>
      </div>
    </form>
  );
}
