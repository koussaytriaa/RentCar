import { useState } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { messageErreur } from "../../styles";

export default function ComplaintForm({ onSubmit, onCancel }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const texte = message.trim();
    if (texte.length < 10) return setError("Décrivez le problème en 10 caractères au moins.");
    if (texte.length > 1000) return setError("1000 caractères maximum.");
    setError("");
    setServerError("");
    setSubmitting(true);
    try {
      await onSubmit(texte);
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <Input
        as="textarea"
        label="Que s'est-il passé ?"
        rows={5}
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          if (error) setError("");
        }}
        error={error}
        hint={`${message.trim().length} / 1000. L'équipe RentCar vous répond ici, dans vos réservations.`}
        autoFocus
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
          Envoyer la réclamation
        </Button>
      </div>
    </form>
  );
}
