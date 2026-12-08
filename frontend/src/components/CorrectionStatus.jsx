import { useState } from "react";
import toast from "react-hot-toast";
import { Check, RotateCcw } from "lucide-react";
import Button from "./ui/Button";
import Modal from "./ui/Modal";
import CorrectionForm from "./forms/CorrectionForm";
import { formatDate } from "../lib/format";

// Suivi d'une demande de correction, vu par celui qui l'a faite (agence ou admin).
//   « demandee »  : en attente de l'utilisateur (avec ce qu'il a déjà modifié) ;
//   « a_verifier » : il dit avoir corrigé → Valider ou Redemander (si peutVerifier).
// onValider() et onRedemander(message) font l'appel API et renvoient une promesse.
// children : actions en plus pendant la vérification (ex. « Voir la pièce d'identité »).
export default function CorrectionStatus({ correction: c, nom, afficherAuteur = false, peutVerifier, onValider, onRedemander, children }) {
  const [enCours, setEnCours] = useState(false);
  const [redemande, setRedemande] = useState(false);
  const parAgence = afficherAuteur && c.auteur?.role === "agence" ? ` par l'agence ${c.auteur.nom}` : "";

  async function valider() {
    setEnCours(true);
    try {
      await onValider();
      toast.success(`Correction validée. ${nom} est prévenu.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnCours(false);
    }
  }

  async function redemander(message) {
    await onRedemander(message);
    setRedemande(false);
    toast.success(`Nouvelle demande envoyée à ${nom}.`);
  }

  if (c.statut === "a_verifier")
    return (
      <div className="rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm">
        <p className="font-semibold">
          À vérifier : {nom} indique avoir corrigé{c.faiteLe ? ` le ${formatDate(c.faiteLe)}` : ""}
        </p>
        <p className="mt-1">
          <span className="text-muted">Modifié : </span>
          <span className="font-medium">{c.changements.join(", ")}</span>
        </p>
        <p className="mt-1 break-words text-muted">
          Demande{parAgence} : « {c.message} »
        </p>
        {peutVerifier && (
          <div className="mt-3 flex flex-wrap gap-2">
            {children}
            <Button size="sm" variant="secondary" onClick={() => setRedemande(true)}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Redemander
            </Button>
            <Button size="sm" loading={enCours} onClick={valider}>
              <Check className="size-4" aria-hidden="true" />
              Valider la correction
            </Button>
          </div>
        )}
        <Modal open={redemande} onClose={() => setRedemande(false)} title={`Correction non conforme`} description={`Expliquez à ${nom} ce qui ne va toujours pas.`}>
          <CorrectionForm key={String(redemande)} onSubmit={redemander} onCancel={() => setRedemande(false)} />
        </Modal>
      </div>
    );

  return (
    <div className="rounded-xl border border-danger/30 bg-danger/8 p-4 text-sm">
      <p className="font-semibold">
        Correction demandée le {formatDate(c.date)}
        {parAgence}
        {c.relances > 0 && ` (relance n° ${c.relances})`}
      </p>
      <p className="mt-1 break-words text-ink/85">« {c.message} »</p>
      <p className="mt-1 text-muted">
        En attente de {nom}.{c.changements.length > 0 && ` Déjà modifié : ${c.changements.join(", ")}.`}
      </p>
    </div>
  );
}
