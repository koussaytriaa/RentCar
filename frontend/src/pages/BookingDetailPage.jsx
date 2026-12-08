import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, Check, Eye, FileDown, Mail, MessageSquareWarning, Phone, Star, X } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Avatar, { VerifiedBadge } from "../components/ui/Avatar";
import Stars from "../components/ui/Stars";
import Skeleton from "../components/ui/Skeleton";
import { ErrorState } from "../components/ui/EmptyState";
import Timeline from "../components/Timeline";
import ReviewForm from "../components/forms/ReviewForm";
import ComplaintForm from "../components/forms/ComplaintForm";
import CorrectionForm from "../components/forms/CorrectionForm";
import HistoriqueButton from "../components/HistoriqueButton";
import CorrectionStatus from "../components/CorrectionStatus";
import useFetch from "../hooks/useFetch";
import useAuth from "../hooks/useAuth";
import { apiRequest, createReview, imagePrivee } from "../lib/api";
import { aUnRecu, chronologie, estTerminee, peutAnnuler, telechargerRecu } from "../lib/bookings";
import { BOOKING_BASE } from "../lib/constants";
import { firstCarImage } from "../lib/images";
import { formatDate, formatDateHeure, formatPrix, joursEntre, pluriel, statutAffiche } from "../lib/format";
import { panneau, titreSection } from "../styles";

// Fiche d'une personne (client vu par l'agence/l'admin, ou agence vue par le client).
function Personne({ titre, personne, cin }) {
  if (!personne) return <p className="text-sm text-muted">Compte supprimé.</p>;
  return (
    <div>
      <h3 className="text-sm font-medium text-muted">{titre}</h3>
      <div className="mt-3 flex items-center gap-3">
        <Avatar user={personne} size="md" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{personne.nom}</p>
          {personne.verified && <VerifiedBadge />}
        </div>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {personne.telephone && (
          <li className="flex items-center gap-2">
            <Phone className="size-4 text-muted" aria-hidden="true" />
            <a href={`tel:${personne.telephone.replace(/\s/g, "")}`} className="hover:underline">{personne.telephone}</a>
          </li>
        )}
        {personne.email && (
          <li className="flex items-center gap-2">
            <Mail className="size-4 text-muted" aria-hidden="true" />
            <a href={`mailto:${personne.email}`} className="truncate hover:underline">{personne.email}</a>
          </li>
        )}
        {cin !== undefined && (
          <li className="flex items-center gap-2 text-muted">
            <span className="font-medium text-ink/80">CIN</span>
            <span className="tabular-nums">{cin || "non renseigné"}</span>
          </li>
        )}
      </ul>
    </div>
  );
}

export default function BookingDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, setData, loading, error, reload } = useFetch(`/bookings/${id}`);
  const [modale, setModale] = useState(""); // "annuler" | "refuser" | "avis" | "reclamation" | "correction"
  const [piece, setPiece] = useState(""); // URL blob: de la pièce d'identité du client, pendant une vérification

  const base = BOOKING_BASE[user.role];
  const retour = (
    <Link to={base} className="mb-4 inline-flex h-10 items-center gap-1.5 text-sm font-medium text-ink/70 hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden="true" />
      Retour aux réservations
    </Link>
  );

  if (error && !data)
    return (
      <>
        {retour}
        <ErrorState message={error} onRetry={reload} />
      </>
    );
  if (loading && !data)
    return (
      <>
        {retour}
        <Skeleton className="h-10 w-72" />
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </>
    );

  const { booking: b, avis, reclamations } = data;
  const jours = joursEntre(b.dateDebut, b.dateFin);
  const image = firstCarImage(b.car);
  const maj = (champs) => setData((d) => ({ ...d, booking: { ...d.booking, ...champs } }));

  // ---------- Actions ----------
  async function annuler() {
    const { booking } = await apiRequest(`/bookings/${b._id}/annuler`, { method: "PATCH" });
    maj({ statut: booking.statut, historique: booking.historique });
    toast.success("Réservation annulée.");
  }

  async function decider(statut) {
    // Une erreur remonte à l'appelant : fenêtre de confirmation (Refuser) ou toast (Accepter).
    const { booking } = await apiRequest(`/bookings/${b._id}/statut`, { method: "PATCH", body: { statut } });
    maj({ statut: booking.statut, historique: booking.historique, numeroRecu: booking.numeroRecu });
    toast.success(statut === "confirmee" ? "Réservation confirmée. Le client est prévenu." : "Demande refusée.");
  }

  async function donnerAvis({ note, commentaire }) {
    const { review } = await createReview({ booking: b._id, note, commentaire });
    setData((d) => ({ ...d, avis: review }));
    setModale("");
    toast.success("Merci pour votre avis !");
  }

  async function reclamer(message) {
    const { complaint } = await apiRequest("/complaints", { method: "POST", body: { booking: b._id, message } });
    setData((d) => ({ ...d, reclamations: [complaint, ...d.reclamations] }));
    setModale("");
    toast.success("Réclamation envoyée. L'équipe RentCar vous répondra.");
  }

  // Agence : demande à son client de corriger son profil (bannière + notification chez lui).
  async function demanderCorrection(message) {
    const { correction } = await apiRequest(`/bookings/${b._id}/correction`, { method: "POST", body: { message } });
    setData((d) => ({ ...d, booking: { ...d.booking, client: { ...d.booking.client, correction } } }));
    setModale("");
    toast.success(`${b.client.nom} a reçu votre demande. Vous serez notifié quand il l'aura faite.`);
  }

  // Vérification d'une correction : l'agence passe par la réservation, l'admin par le compte.
  const baseCorrection = user.role === "agence" ? `/bookings/${b._id}/correction` : `/users/${b.client?._id}/correction`;
  const majCorrection = (correction) => setData((d) => ({ ...d, booking: { ...d.booking, client: { ...d.booking.client, correction } } }));

  async function voirPiece() {
    try {
      setPiece(await imagePrivee(`/users/${b.client._id}/piece`));
    } catch (err) {
      toast.error(err.message);
    }
  }
  function fermerPiece() {
    URL.revokeObjectURL(piece);
    setPiece("");
  }

  const client = user.role === "client";
  const agence = user.role === "agence";
  const reclamationOuverte = reclamations.some((r) => r.statut === "ouverte");

  return (
    <>
      {retour}
      <PageHeader
        titre={b.car ? `${b.car.marque} ${b.car.modele}` : "Réservation"}
        actions={
          <>
            {aUnRecu(b) && (
              <Button variant="secondary" size="sm" onClick={() => telechargerRecu(b)}>
                <FileDown className="size-4" aria-hidden="true" />
                Télécharger le reçu
              </Button>
            )}
            {client && peutAnnuler(b) && (
              <Button variant="danger" size="sm" onClick={() => setModale("annuler")}>
                <X className="size-4" aria-hidden="true" />
                Annuler
              </Button>
            )}
            {agence && b.statut === "en_attente" && (
              <>
                <Button variant="danger" size="sm" onClick={() => setModale("refuser")}>Refuser</Button>
                <Button size="sm" onClick={() => decider("confirmee").catch((e) => toast.error(e.message))}>
                  <Check className="size-4" aria-hidden="true" />
                  Accepter
                </Button>
              </>
            )}
          </>
        }
      >
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
          <Badge statut={statutAffiche(b)} />
          {b.numeroRecu && <span className="tabular-nums">Reçu {b.numeroRecu}</span>}
          <span>Demandée le {formatDateHeure(b.createdAt)}</span>
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Location */}
          <section aria-labelledby="titre-location" className={`${panneau} overflow-hidden`}>
            <h2 id="titre-location" className="sr-only">La location</h2>
            <div className="grid grid-cols-1 sm:grid-cols-[16rem_1fr]">
              <div className="aspect-[3/2] bg-ink/5 sm:aspect-auto">
                {image && <img src={image} alt="" className="size-full object-cover" />}
              </div>
              <div className="p-5 sm:p-6">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  <div>
                    <dt className="text-muted">Départ</dt>
                    <dd className="mt-0.5 font-semibold">{formatDate(b.dateDebut)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Retour</dt>
                    <dd className="mt-0.5 font-semibold">{formatDate(b.dateFin)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Lieu de retrait</dt>
                    <dd className="mt-0.5 font-semibold">{b.car?.ville || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Durée</dt>
                    <dd className="mt-0.5 font-semibold">{pluriel(jours, "jour")}</dd>
                  </div>
                </dl>
                {/* Détail du prix : jours × prix par jour = total */}
                <div className="mt-5 border-t border-ink/10 pt-4 text-sm">
                  <p className="flex justify-between text-muted">
                    <span>{pluriel(jours, "jour")} × {formatPrix(jours ? b.prixTotal / jours : 0)}</span>
                    <span className="tabular-nums">{formatPrix(b.prixTotal)}</span>
                  </p>
                  <p className="mt-2 flex items-baseline justify-between">
                    <span className="font-semibold">Total</span>
                    <span className="font-stretch-expanded text-2xl font-extrabold tabular-nums">{formatPrix(b.prixTotal)}</span>
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Avis */}
          {(avis || (client && estTerminee(b))) && (
            <section aria-labelledby="titre-avis" className={`${panneau} p-5 sm:p-6`}>
              <h2 id="titre-avis" className={titreSection}>Avis</h2>
              {avis ? (
                <div className="mt-3">
                  <Stars note={avis.note} size="lg" />
                  {avis.commentaire && <p className="mt-2 text-ink/90">« {avis.commentaire} »</p>}
                  <p className="mt-1 text-sm text-muted">Publié le {formatDate(avis.createdAt)}</p>
                </div>
              ) : (
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted">Comment s'est passée la location ? Votre avis aide les autres clients.</p>
                  <Button size="sm" onClick={() => setModale("avis")}>
                    <Star className="size-4" aria-hidden="true" />
                    Donner mon avis
                  </Button>
                </div>
              )}
            </section>
          )}

          {/* Réclamations */}
          {(reclamations.length > 0 || client) && (
            <section aria-labelledby="titre-reclamations" className={`${panneau} p-5 sm:p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="titre-reclamations" className={titreSection}>Réclamations</h2>
                {client && !reclamationOuverte && (
                  <Button size="sm" variant="secondary" onClick={() => setModale("reclamation")}>
                    <MessageSquareWarning className="size-4" aria-hidden="true" />
                    Signaler un problème
                  </Button>
                )}
              </div>
              {reclamations.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Un souci avec cette location ? Signalez-le : l'équipe RentCar vous répond ici.</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {reclamations.map((r) => (
                    <li key={r._id} className="rounded-xl border border-ink/10 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge statut={r.statut} />
                        <span className="text-xs text-muted">{formatDateHeure(r.createdAt)}</span>
                      </div>
                      <p className="mt-2 text-sm">{r.message}</p>
                      {r.reponse && (
                        <p className="mt-3 rounded-lg bg-ok/10 p-3 text-sm">
                          <span className="font-semibold">Réponse de RentCar : </span>
                          {r.reponse}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section aria-labelledby="titre-suivi" className={`${panneau} p-5 sm:p-6`}>
            <h2 id="titre-suivi" className={`${titreSection} mb-5`}>Suivi</h2>
            <Timeline etapes={chronologie(b)} />
          </section>

          <section aria-label="Contacts" className={`${panneau} space-y-6 p-5 sm:p-6`}>
            {!client && (
              <div>
                <Personne titre="Client" personne={b.client} cin={b.client?.cin} />
                {b.client?.correction && (
                  <div className="mt-4">
                    <CorrectionStatus
                      correction={b.client.correction}
                      nom={b.client.nom}
                      afficherAuteur={user.role === "admin"}
                      peutVerifier
                      onValider={async () => {
                        await apiRequest(`${baseCorrection}/valider`, { method: "POST" });
                        majCorrection(null);
                      }}
                      onRedemander={async (message) => {
                        const { correction } = await apiRequest(`${baseCorrection}/redemander`, { method: "POST", body: { message } });
                        majCorrection({ ...b.client.correction, ...correction, statut: "demandee", changements: [] });
                      }}
                    >
                      {b.client.aPieceIdentite && (
                        <Button size="sm" variant="secondary" onClick={voirPiece}>
                          <Eye className="size-4" aria-hidden="true" />
                          Voir la pièce d'identité
                        </Button>
                      )}
                    </CorrectionStatus>
                  </div>
                )}
                {b.client && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {/* Agence : ses réservations avec ce client ; admin : tout l'historique */}
                    <HistoriqueButton path={agence ? `/bookings/${b._id}/historique-client` : `/admin/users/${b.client._id}/historique`} />
                    {agence && ["en_attente", "confirmee"].includes(b.statut) && b.client.correction?.statut !== "a_verifier" && (
                      <Button variant="secondary" size="sm" onClick={() => setModale("correction")}>
                        <MessageSquareWarning className="size-4" aria-hidden="true" />
                        {b.client.correction ? "Nouvelle demande de correction" : "Demander une correction"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
            {!agence && (
              <div>
                <Personne titre="Agence" personne={b.car?.owner} />
                {/* Admin : historique complet de l'agence (voitures, réservations reçues, avis…) */}
                {user.role === "admin" && b.car?.owner && (
                  <HistoriqueButton path={`/admin/users/${b.car.owner._id}/historique`} className="mt-4" />
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog open={modale === "annuler"} onClose={() => setModale("")} onConfirm={annuler} titre="Annuler cette réservation ?" libelle="Annuler la réservation" danger>
        L'agence sera prévenue. Cette action est définitive.
      </ConfirmDialog>
      <ConfirmDialog open={modale === "refuser"} onClose={() => setModale("")} onConfirm={() => decider("refusee")} titre="Refuser cette demande ?" libelle="Refuser la demande" danger>
        {b.client?.nom || "Le client"} sera prévenu et la voiture redeviendra disponible sur ces dates.
      </ConfirmDialog>
      <Modal open={modale === "avis"} onClose={() => setModale("")} title="Donner mon avis" description={b.car ? `${b.car.marque} ${b.car.modele}` : ""}>
        <ReviewForm onSubmit={donnerAvis} onCancel={() => setModale("")} />
      </Modal>
      <Modal open={modale === "reclamation"} onClose={() => setModale("")} title="Signaler un problème" description="Décrivez ce qui s'est passé : l'équipe RentCar vous répondra.">
        <ComplaintForm onSubmit={reclamer} onCancel={() => setModale("")} />
      </Modal>
      <Modal
        open={modale === "correction"}
        onClose={() => setModale("")}
        title={`Demander une correction à ${b.client?.nom || "ce client"}`}
        description="Par exemple une photo floue ou un permis illisible. Seul l'administrateur peut poser le badge « vérifié »."
      >
        <CorrectionForm key={modale} onSubmit={demanderCorrection} onCancel={() => setModale("")} />
      </Modal>
      <Modal open={Boolean(piece)} onClose={fermerPiece} title={`Pièce d'identité de ${b.client?.nom || "ce client"}`} size="lg">
        {piece && <img src={piece} alt={`Pièce d'identité de ${b.client?.nom}`} className="max-h-[70vh] w-full rounded-lg bg-ink/5 object-contain" />}
      </Modal>
    </>
  );
}
