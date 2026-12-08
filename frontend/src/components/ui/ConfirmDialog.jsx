import { useState } from "react";
import Modal from "./Modal";
import Button from "./Button";
import { messageErreur } from "../../styles";

// Confirmation d'une action importante (supprimer, refuser, suspendre).
// onConfirm est asynchrone : la modale reste ouverte et affiche l'erreur si l'appel échoue.
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  titre,
  children,
  libelle = "Confirmer",
  danger = false,
}) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function confirmer() {
    setEnCours(true);
    setErreur("");
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        setErreur("");
        onClose();
      }}
      title={titre}
    >
      <div className="text-sm text-ink/85">{children}</div>
      {erreur && (
        <p role="alert" className={`mt-4 ${messageErreur}`}>
          {erreur}
        </p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button variant={danger ? "danger" : "primary"} loading={enCours} onClick={confirmer}>
          {libelle}
        </Button>
      </div>
    </Modal>
  );
}
