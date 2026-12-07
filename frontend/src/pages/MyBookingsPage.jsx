import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CalendarDays, CarFront, Phone } from "lucide-react";
import AnimatedBackground from "../components/layout/AnimatedBackground";
import ComplaintForm from "../components/forms/ComplaintForm";
import ReviewForm from "../components/forms/ReviewForm";
import Stars from "../components/ui/Stars";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Modal from "../components/ui/Modal";
import useFetch from "../hooks/useFetch";
import { apiRequest, createReview, deleteReview } from "../lib/api";
import { firstCarImage } from "../lib/images";
import { aujourdhui, formatDate, formatPeriode, formatPrix, joursEntre, pluriel } from "../lib/format";
import { messageErreur, messageSucces, titrePage, titreSection, wrap } from "../styles";

const ACTIVES = ["en_attente", "confirmee"];

// Même règle que l'API : on note une location confirmée dont le jour du retour est arrivé.
const estTerminee = (b) => b.statut === "confirmee" && b.dateFin.slice(0, 10) <= aujourdhui();

function BookingRow({ booking, plainteOuverte, avis, onCancel, onComplain, onReview, onDeleteReview }) {
  const car = booking.car;
  const image = firstCarImage(car);
  // Même règle que l'API : une demande en attente s'annule toujours, une location
  // confirmée jusqu'au jour du départ.
  const annulable =
    booking.statut === "en_attente" || (booking.statut === "confirmee" && booking.dateDebut.slice(0, 10) >= aujourdhui());
  const jours = joursEntre(booking.dateDebut, booking.dateFin);

  return (
    <Card as="li" className="flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="aspect-[3/2] w-full shrink-0 overflow-hidden rounded-xl bg-ink/5 sm:w-40">
        {image ? (
          <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-muted">
            <CarFront className="size-8" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="font-stretch-semi-expanded text-lg font-bold tracking-tight">
            {car ? `${car.marque} ${car.modele}` : "Voiture retirée du catalogue"}
          </h3>
          <Badge statut={booking.statut} />
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink/80">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4 text-muted" aria-hidden="true" />
            {formatPeriode(booking.dateDebut, booking.dateFin)} ({pluriel(jours, "jour")})
          </span>
          {car?.owner && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="size-4 text-muted" aria-hidden="true" />
              {car.owner.nom}
              {car.owner.telephone && `, ${car.owner.telephone}`}
            </span>
          )}
        </p>
        {avis && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="text-muted">Votre avis</span>
            <Stars note={avis.note} size="sm" />
            {avis.commentaire && <span className="line-clamp-1 max-w-md text-ink/80">« {avis.commentaire} »</span>}
            <button
              type="button"
              onClick={() => onDeleteReview(avis)}
              className="font-semibold text-ink/70 underline-offset-4 hover:text-danger hover:underline"
            >
              Supprimer<span className="sr-only"> mon avis</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-row items-center justify-between gap-4 sm:flex-col sm:items-end">
        <p className="font-stretch-semi-expanded text-xl font-extrabold tabular-nums">{formatPrix(booking.prixTotal)}</p>
        <div className="flex flex-wrap justify-end gap-2">
          {annulable && (
            <Button variant="danger" size="sm" onClick={() => onCancel(booking)}>
              Annuler
            </Button>
          )}
          {car && !avis && estTerminee(booking) && (
            <Button size="sm" onClick={() => onReview(booking)}>
              Donner mon avis
            </Button>
          )}
          {!plainteOuverte && (
            <Button variant="secondary" size="sm" onClick={() => onComplain(booking)}>
              Signaler un problème
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function MyBookingsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const bookingsReq = useFetch("/bookings/mine");
  const complaintsReq = useFetch("/complaints/mine");
  const reviewsReq = useFetch("/reviews/mine");
  const [flash, setFlash] = useState(location.state?.flash || "");
  const [aAnnuler, setAAnnuler] = useState(null);
  const [plainteSur, setPlainteSur] = useState(null);
  const [avisSur, setAvisSur] = useState(null);
  const [avisASupprimer, setAvisASupprimer] = useState(null);
  const [actionError, setActionError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // Le message de confirmation vient de l'historique : on l'en retire une fois lu,
  // sinon il reviendrait à chaque rechargement ou retour arrière.
  useEffect(() => {
    if (location.state?.flash) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  const bookings = useMemo(() => bookingsReq.data?.bookings || [], [bookingsReq.data]);
  const complaints = useMemo(() => complaintsReq.data?.complaints || [], [complaintsReq.data]);

  // Réservations ayant déjà une réclamation ouverte (pas de doublon possible).
  const plaintesOuvertes = useMemo(
    () => new Set(complaints.filter((c) => c.statut === "ouverte").map((c) => c.booking?._id)),
    [complaints]
  );

  // Avis déjà donnés, par réservation (un seul possible par réservation).
  const avisParReservation = useMemo(
    () => new Map((reviewsReq.data?.reviews || []).map((r) => [r.booking, r])),
    [reviewsReq.data]
  );

  const aVenir = bookings.filter((b) => ACTIVES.includes(b.statut) && b.dateFin.slice(0, 10) > aujourdhui());
  const historique = bookings.filter((b) => !aVenir.includes(b));

  async function confirmCancel() {
    setCancelling(true);
    setActionError("");
    try {
      const { booking } = await apiRequest(`/bookings/${aAnnuler._id}/annuler`, { method: "PATCH" });
      // Mise à jour locale : on garde l'agence (owner) déjà chargée.
      bookingsReq.setData((d) => ({
        bookings: d.bookings.map((b) => (b._id === booking._id ? { ...b, statut: booking.statut } : b)),
      }));
      setFlash("Réservation annulée. Les dates sont de nouveau libres pour les autres clients.");
      setAAnnuler(null);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setCancelling(false);
    }
  }

  async function sendComplaint(message) {
    const { complaint } = await apiRequest("/complaints", {
      method: "POST",
      body: { booking: plainteSur._id, message },
    });
    complaintsReq.setData((d) => ({ complaints: [complaint, ...(d?.complaints || [])] }));
    setFlash("Réclamation envoyée. Vous verrez la réponse de l'équipe ci-dessous.");
    setPlainteSur(null);
  }

  async function sendReview({ note, commentaire }) {
    const { review } = await createReview({ booking: avisSur._id, note, commentaire });
    reviewsReq.setData((d) => ({ reviews: [review, ...(d?.reviews || [])] }));
    setFlash("Merci ! Votre avis est publié sur la page de la voiture.");
    setAvisSur(null);
  }

  async function confirmDeleteReview() {
    setCancelling(true);
    setActionError("");
    try {
      await deleteReview(avisASupprimer._id);
      reviewsReq.setData((d) => ({ reviews: d.reviews.filter((r) => r._id !== avisASupprimer._id) }));
      setFlash("Avis supprimé.");
      setAvisASupprimer(null);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setCancelling(false);
    }
  }

  const renderList = (list) => (
    <ul className="mt-5 space-y-4">
      {list.map((b) => (
        <BookingRow
          key={b._id}
          booking={b}
          plainteOuverte={plaintesOuvertes.has(b._id)}
          avis={avisParReservation.get(b._id)}
          onCancel={(booking) => {
            setActionError("");
            setAAnnuler(booking);
          }}
          onComplain={setPlainteSur}
          onReview={setAvisSur}
          onDeleteReview={(review) => {
            setActionError("");
            setAvisASupprimer(review);
          }}
        />
      ))}
    </ul>
  );

  return (
    <div className="relative">
      <AnimatedBackground strength="fort" />
      <div className={`${wrap} pt-28 pb-20`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className={titrePage}>Mes réservations</h1>
            <p className="mt-2 text-muted">
              Suivez vos demandes, annulez avant le départ, signalez un problème et notez vos locations terminées.
            </p>
          </div>
          <Button to="/accueil#recherche">Réserver une autre voiture</Button>
        </div>

        {flash && (
          <p role="status" className={`${messageSucces} mt-6`}>
            {flash}{" "}
            <button type="button" onClick={() => setFlash("")} className="ml-2 font-semibold underline underline-offset-4">
              Masquer
            </button>
          </p>
        )}

        {bookingsReq.loading ? (
          <ul className="mt-8 space-y-4" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="h-32 animate-pulse rounded-2xl bg-ink/8" />
            ))}
          </ul>
        ) : bookingsReq.error ? (
          <div className="mt-8 space-y-4">
            <p role="alert" className={messageErreur}>
              {bookingsReq.error}
            </p>
            <Button variant="secondary" onClick={bookingsReq.reload}>
              Réessayer
            </Button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="mt-8 flex flex-col items-start gap-4 rounded-2xl border border-dashed border-ink/15 p-8 sm:p-10">
            <CarFront className="size-8 text-muted" aria-hidden="true" />
            <p className="font-stretch-semi-expanded text-xl font-bold">Pas encore de réservation.</p>
            <p className="text-muted">Choisissez une ville et vos dates : les voitures libres s'affichent en premier.</p>
            <Button to="/accueil#recherche">Trouver une voiture</Button>
          </div>
        ) : (
          <>
            <section className="mt-10" aria-labelledby="titre-a-venir">
              <h2 id="titre-a-venir" className={titreSection}>
                À venir ({aVenir.length})
              </h2>
              {aVenir.length ? renderList(aVenir) : <p className="mt-3 text-muted">Aucune location à venir.</p>}
            </section>
            {historique.length > 0 && (
              <section className="mt-12" aria-labelledby="titre-historique">
                <h2 id="titre-historique" className={titreSection}>
                  Historique ({historique.length})
                </h2>
                {renderList(historique)}
              </section>
            )}
          </>
        )}

        {/* ---------- Réclamations ---------- */}
        <section className="mt-14" aria-labelledby="titre-reclamations">
          <h2 id="titre-reclamations" className={titreSection}>
            Mes réclamations
          </h2>
          {complaintsReq.loading ? (
            <div className="mt-5 h-24 animate-pulse rounded-2xl bg-ink/8" aria-hidden="true" />
          ) : complaintsReq.error ? (
            <p role="alert" className={`${messageErreur} mt-5`}>
              {complaintsReq.error}
            </p>
          ) : complaints.length === 0 ? (
            <p className="mt-3 text-muted">
              Aucune réclamation. En cas de souci avec une location, utilisez « Signaler un problème » sur la réservation.
            </p>
          ) : (
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
              {complaints.map((c) => (
                <Card as="li" key={c._id} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold">
                      {c.booking?.car ? `${c.booking.car.marque} ${c.booking.car.modele}` : "Réservation"}
                    </p>
                    <Badge statut={c.statut} />
                  </div>
                  <p className="mt-1 text-sm text-muted">Envoyée le {formatDate(c.createdAt)}</p>
                  <p className="mt-3 leading-relaxed text-ink/85">{c.message}</p>
                  {c.reponse && (
                    <div className="mt-4 rounded-xl border-l-2 border-accent bg-ink/5 p-4 text-sm">
                      <p className="font-semibold">Réponse de RentCar</p>
                      <p className="mt-1 leading-relaxed text-ink/85">{c.reponse}</p>
                    </div>
                  )}
                </Card>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal
        open={Boolean(aAnnuler)}
        onClose={() => setAAnnuler(null)}
        title="Annuler cette réservation ?"
        description={
          aAnnuler?.car
            ? `${aAnnuler.car.marque} ${aAnnuler.car.modele}, ${formatPeriode(aAnnuler.dateDebut, aAnnuler.dateFin)}`
            : undefined
        }
      >
        <p className="text-ink/85">L'agence est prévenue et les dates redeviennent disponibles. Cette action est définitive.</p>
        {actionError && <p role="alert" className={`${messageErreur} mt-4`}>{actionError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setAAnnuler(null)}>
            Garder la réservation
          </Button>
          <Button variant="danger" loading={cancelling} onClick={confirmCancel}>
            Annuler la réservation
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(plainteSur)}
        onClose={() => setPlainteSur(null)}
        title="Signaler un problème"
        description={
          plainteSur?.car ? `${plainteSur.car.marque} ${plainteSur.car.modele}, ${formatPeriode(plainteSur.dateDebut, plainteSur.dateFin)}` : undefined
        }
      >
        <ComplaintForm onSubmit={sendComplaint} onCancel={() => setPlainteSur(null)} />
      </Modal>

      <Modal
        open={Boolean(avisSur)}
        onClose={() => setAvisSur(null)}
        title="Donner mon avis"
        description={
          avisSur?.car ? `${avisSur.car.marque} ${avisSur.car.modele}, ${formatPeriode(avisSur.dateDebut, avisSur.dateFin)}` : undefined
        }
      >
        <ReviewForm onSubmit={sendReview} onCancel={() => setAvisSur(null)} />
      </Modal>

      <Modal
        open={Boolean(avisASupprimer)}
        onClose={() => setAvisASupprimer(null)}
        title="Supprimer votre avis ?"
        description={avisASupprimer?.car ? `${avisASupprimer.car.marque} ${avisASupprimer.car.modele}` : undefined}
      >
        <p className="text-ink/85">L'avis disparaît de la page de la voiture. Vous pourrez en donner un nouveau pour cette location.</p>
        {actionError && <p role="alert" className={`${messageErreur} mt-4`}>{actionError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setAvisASupprimer(null)}>
            Garder l'avis
          </Button>
          <Button variant="danger" loading={cancelling} onClick={confirmDeleteReview}>
            Supprimer l'avis
          </Button>
        </div>
      </Modal>
    </div>
  );
}

