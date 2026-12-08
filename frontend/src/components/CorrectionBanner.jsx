import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Hourglass, MessageSquareWarning } from "lucide-react";
import Button from "./ui/Button";
import { apiRequest } from "../lib/api";
import { formatDate } from "../lib/format";

// Bannière en haut de l'espace connecté quand une correction du profil est demandée.
//   « demandee »  : rouge, le message de l'auteur ; sur /profil, le bouton « J'ai fait la correction »
//                   (refusé par le serveur tant que rien n'a été modifié) ;
//   « a_verifier » : bleue, « en attente de vérification » : c'est l'auteur qui valide, pas l'utilisateur.
export default function CorrectionBanner({ user, surProfil, onUser }) {
  const [envoi, setEnvoi] = useState(false);
  const c = user.correction;
  const auteur = c.auteur?.role === "agence" ? `L'agence ${c.auteur.nom}` : "L'administrateur";

  async function correctionFaite() {
    setEnvoi(true);
    try {
      const { user: u } = await apiRequest("/users/me/correction-faite", { method: "POST" });
      onUser(u);
      toast.success(`Merci ! ${auteur} va vérifier votre correction.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  if (c.statut === "a_verifier")
    return (
      <div role="status" className="mb-6 flex gap-3 rounded-2xl border border-info/35 bg-info/8 p-4">
        <Hourglass className="mt-0.5 size-5 shrink-0 text-info" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold">Correction envoyée, en attente de vérification</p>
          <p className="mt-1 text-sm text-ink/85">
            {auteur} vérifie vos modifications ({c.changements.join(", ")}). Vous serez notifié de sa décision.
          </p>
        </div>
      </div>
    );

  const rien = c.changements.length === 0;
  return (
    <div role="status" className="mb-6 flex flex-col gap-3 rounded-2xl border border-danger/35 bg-danger/8 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold">
            {c.relances > 0 ? `${auteur} n'a pas validé votre correction` : `${auteur} vous demande de corriger votre profil`}
          </p>
          <p className="mt-1 text-sm break-words text-ink/85">« {c.message} »</p>
          <p className="mt-1 text-xs text-muted">
            Envoyé le {formatDate(c.date)}.{" "}
            {surProfil &&
              (rien
                ? "Modifiez ci-dessous ce qui est demandé, puis cliquez sur « J'ai fait la correction »."
                : `Déjà modifié : ${c.changements.join(", ")}.`)}
          </p>
        </div>
      </div>
      {surProfil ? (
        <Button size="sm" className="shrink-0" loading={envoi} disabled={rien} onClick={correctionFaite}>
          J'ai fait la correction
        </Button>
      ) : (
        <Link to="/profil" className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
          Corriger mon profil
        </Link>
      )}
    </div>
  );
}
