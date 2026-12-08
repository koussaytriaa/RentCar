import { useState } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";

// Demande de correction du profil (admin → tout utilisateur, agence → ses clients).
// La page fait l'appel API (onSubmit) ; une erreur du serveur s'affiche sous le champ.
export default function CorrectionForm({ onSubmit, onCancel }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const texte = message.trim();
    if (texte.length < 5) return setError("Expliquez ce qu'il faut corriger (5 caractères minimum).");
    setSubmitting(true);
    try {
      await onSubmit(texte);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Input
        as="textarea"
        label="Message pour l'utilisateur"
        rows={4}
        maxLength={500}
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          setError("");
        }}
        error={error}
        hint="Ex. « La photo de votre pièce d'identité est illisible, merci de la renvoyer. » Il la reçoit en notification et en bannière dans son espace."
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" loading={submitting}>
          Envoyer
        </Button>
      </div>
    </form>
  );
}
