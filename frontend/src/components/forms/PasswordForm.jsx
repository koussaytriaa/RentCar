import { useState } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import PasswordToggle from "./PasswordToggle";
import { messageErreur } from "../../styles";

const VIDE = { currentPassword: "", newPassword: "", confirmation: "" };

// Changement du mot de passe : l'actuel est vérifié par le serveur. La page appelle l'API (onSubmit).
export default function PasswordForm({ onSubmit }) {
  const [data, setData] = useState(VIDE);
  const [errors, setErrors] = useState({});
  const [visible, setVisible] = useState(false);
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate({ currentPassword, newPassword, confirmation }) {
    const e = {};
    if (!currentPassword) e.currentPassword = "Saisissez votre mot de passe actuel.";
    if (newPassword.length < 6) e.newPassword = "Au moins 6 caractères.";
    else if (newPassword === currentPassword) e.newPassword = "Choisissez un mot de passe différent de l'actuel.";
    if (confirmation !== newPassword) e.confirmation = "Les deux mots de passe ne sont pas identiques.";
    return e;
  }

  const champ = (nom) => ({
    value: data[nom],
    error: errors[nom],
    type: visible ? "text" : "password",
    onChange: (e) => {
      setData({ ...data, [nom]: e.target.value });
      if (errors[nom]) setErrors({ ...errors, [nom]: "" });
    },
  });

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length) return;
    setServerError("");
    setSubmitting(true);
    try {
      await onSubmit({ currentPassword: data.currentPassword, newPassword: data.newPassword });
      setData(VIDE);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Input
        label="Mot de passe actuel"
        autoComplete="current-password"
        {...champ("currentPassword")}
        trailing={<PasswordToggle visible={visible} onToggle={() => setVisible((v) => !v)} />}
        className="sm:col-span-2"
      />
      <Input label="Nouveau mot de passe" autoComplete="new-password" hint="6 caractères minimum." {...champ("newPassword")} />
      <Input label="Confirmer le nouveau mot de passe" autoComplete="new-password" {...champ("confirmation")} />
      {serverError && (
        <p role="alert" className={`${messageErreur} sm:col-span-2`}>
          {serverError}
        </p>
      )}
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" variant="secondary" loading={submitting}>
          Changer le mot de passe
        </Button>
      </div>
    </form>
  );
}
