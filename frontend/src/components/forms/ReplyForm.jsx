import { useState } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { messageErreur } from "../../styles";

// Réponse de l'administrateur à une réclamation : le texte est envoyé et la
// réclamation passe en "résolue". La page fait l'appel API (onSubmit).
export default function ReplyForm({ initial = "", onSubmit }) {
  const [reponse, setReponse] = useState(initial);
  const [error, setError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const texte = reponse.trim();
    if (texte.length < 2) return setError("Écrivez une réponse pour le client.");
    if (texte.length > 1000) return setError("1000 caractères maximum.");
    setError("");
    setServerError("");
    setSubmitting(true);
    try {
      await onSubmit(texte);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Input
        as="textarea"
        label="Réponse au client"
        rows={3}
        value={reponse}
        onChange={(e) => {
          setReponse(e.target.value);
          if (error) setError("");
        }}
        error={error}
        hint="Le client la lit dans « Mes réclamations » et reçoit une notification."
      />
      {serverError && (
        <p role="alert" className={messageErreur}>
          {serverError}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" size="sm" loading={submitting}>
          Répondre et clore
        </Button>
      </div>
    </form>
  );
}
