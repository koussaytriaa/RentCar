import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { ajouterJours, aujourdhui, chevauche, formatPeriode, formatPrix, joursEntre, pluriel } from "../../lib/format";
import { messageErreur } from "../../styles";

const MAX_JOURS = 90;

// Choix des dates + total calculé en direct. La page envoie la réservation.
export default function BookingForm({ prixParJour, reservations = [], initialDates, onSubmit }) {
  const today = aujourdhui();
  const [dates, setDates] = useState(() => ({
    dateDebut: initialDates?.dateDebut || "",
    dateFin: initialDates?.dateFin || "",
  }));
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Durée, total et conflits recalculés seulement quand les dates changent.
  const resume = useMemo(() => {
    const { dateDebut, dateFin } = dates;
    if (!dateDebut || !dateFin) return { jours: 0, total: 0, erreur: "", conflit: null };
    const jours = joursEntre(dateDebut, dateFin);
    let erreur = "";
    if (dateDebut < today) erreur = "La date de départ est déjà passée.";
    else if (jours < 1) erreur = "Le retour doit être au moins un jour après le départ.";
    else if (jours > MAX_JOURS) erreur = `Durée maximale : ${MAX_JOURS} jours.`;
    const conflit = reservations.find((r) => chevauche(dateDebut, dateFin, r.dateDebut, r.dateFin)) || null;
    return { jours, total: jours * prixParJour, erreur, conflit };
  }, [dates, prixParJour, reservations, today]);

  const update = (e) => {
    const { name, value } = e.target;
    setServerError("");
    setDates((d) => {
      const next = { ...d, [name]: value };
      // Départ déplacé après le retour : on recale le retour au lendemain.
      if (name === "dateDebut" && value && next.dateFin && next.dateFin <= value) next.dateFin = ajouterJours(value, 1);
      return next;
    });
  };

  const pret = dates.dateDebut && dates.dateFin && !resume.erreur && !resume.conflit;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!pret) return;
    setSubmitting(true);
    try {
      await onSubmit(dates);
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Input label="Départ" type="date" name="dateDebut" min={today} max="9999-12-31" value={dates.dateDebut} onChange={update} required />
        <Input
          label="Retour"
          type="date"
          name="dateFin"
          min={dates.dateDebut ? ajouterJours(dates.dateDebut, 1) : ajouterJours(today, 1)}
          max="9999-12-31"
          value={dates.dateFin}
          onChange={update}
          required
        />
      </div>

      {resume.erreur && <p className="text-sm text-danger">{resume.erreur}</p>}
      {resume.conflit && (
        <p className="flex gap-2 text-sm text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Déjà réservée du {formatPeriode(resume.conflit.dateDebut, resume.conflit.dateFin)}. Choisissez d'autres dates.
        </p>
      )}

      <dl className="space-y-2 rounded-xl bg-ink/5 p-4 text-sm" aria-live="polite">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">
            {formatPrix(prixParJour)} × {resume.jours > 0 ? pluriel(resume.jours, "jour") : "… jours"}
          </dt>
          <dd className="tabular-nums">{resume.jours > 0 ? formatPrix(resume.total) : "–"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-ink/10 pt-2">
          <dt className="font-semibold">Total</dt>
          <dd className="font-stretch-semi-expanded text-2xl font-extrabold tabular-nums">
            {resume.jours > 0 && !resume.erreur ? formatPrix(resume.total) : "–"}
          </dd>
        </div>
      </dl>

      {serverError && (
        <p role="alert" className={messageErreur}>
          {serverError}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={!pret}>
        Réserver ces dates
      </Button>
      <p className="text-xs leading-relaxed text-muted">
        L'agence confirme votre demande. Aucun paiement en ligne : vous réglez l'agence à la remise des clés.
      </p>
    </form>
  );
}
