import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, CalendarX2, CarFront, Phone, UserRoundPen } from "lucide-react";
import BookingForm from "../components/forms/BookingForm";
import ReviewList from "../components/ReviewList";
import { NoteMoyenne } from "../components/ui/Stars";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { VerifiedBadge } from "../components/ui/Avatar";
import useFetch from "../hooks/useFetch";
import useAuth from "../hooks/useAuth";
import { apiRequest } from "../lib/api";
import { firstCarImage } from "../lib/images";
import { estDateIso, formatNombre, formatPeriode } from "../lib/format";
import { messageErreur, wrap } from "../styles";

function DetailSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.5fr_1fr]" aria-hidden="true">
      <div className="space-y-6">
        <div className="aspect-[3/2] animate-pulse rounded-2xl bg-ink/8" />
        <div className="h-10 w-2/3 animate-pulse rounded bg-ink/10" />
        <div className="h-24 animate-pulse rounded-2xl bg-ink/8" />
      </div>
      <div className="h-96 animate-pulse rounded-2xl bg-ink/8" />
    </div>
  );
}

export default function CarDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { data, loading, error } = useFetch(`/cars/${id}`);
  const reviewsReq = useFetch(`/reviews/car/${id}`);

  const car = data?.car;
  const reservations = data?.reservations || [];
  const image = firstCarImage(car);
  // Dates reprises de la recherche (lien partageable) : ignorées si elles sont mal formées.
  const dateUrl = (nom) => (estDateIso(searchParams.get(nom)) ? searchParams.get(nom) : "");
  const initialDates = { dateDebut: dateUrl("dateDebut"), dateFin: dateUrl("dateFin") };

  // La page fait l'appel API ; le formulaire ne fait que collecter les dates.
  // Une erreur (dates prises, profil incomplet : code PROFIL_INCOMPLET) s'affiche dans le formulaire.
  async function handleBooking(dates) {
    const { booking } = await apiRequest("/bookings", { method: "POST", body: { car: id, ...dates } });
    toast.success(`Demande envoyée pour la ${booking.car.marque} ${booking.car.modele}. L'agence va la confirmer.`);
    navigate(`/client/reservations/${booking._id}`);
  }

  const specs = car
    ? [
        ["Année", car.annee],
        ["Carburant", car.carburant],
        ["Boîte", car.boite],
        ["Places", car.places],
        ["Ville", car.ville],
      ]
    : [];

  return (
    <div className={`${wrap} pt-24 pb-20`}>
      <Button variant="ghost" size="sm" to="/accueil#voitures" className="-ml-3 mb-6">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Toutes les voitures
      </Button>

      {loading ? (
        <DetailSkeleton />
      ) : error || !car ? (
        <div className="max-w-xl space-y-4">
          <h1 className="font-stretch-expanded text-3xl font-extrabold tracking-tight">Voiture introuvable</h1>
          <p role="alert" className={messageErreur}>
            {error || "Cette annonce n'existe pas ou n'est plus en ligne."}
          </p>
          <Button to="/accueil">Voir les voitures disponibles</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.5fr_1fr] lg:items-start">
          {/* ---------- Voiture ---------- */}
          <article>
            <div className="overflow-hidden rounded-2xl border border-ink/10 bg-ink/5">
              {image ? (
                <img src={image} alt={`${car.marque} ${car.modele}`} className="aspect-[3/2] w-full object-cover" />
              ) : (
                <div className="grid aspect-[3/2] place-items-center text-muted">
                  <CarFront className="size-16" aria-hidden="true" />
                </div>
              )}
            </div>

            <div className="mt-8">
              <p className="text-lg text-muted">{car.marque}</p>
              <h1 className="font-stretch-expanded text-4xl leading-none font-extrabold tracking-tight sm:text-5xl">{car.modele}</h1>
              <p className="mt-3 text-muted">
                Proposée par <span className="font-semibold text-ink">{car.owner?.nom || "une agence"}</span>
                {car.owner?.verified && <VerifiedBadge className="ml-2 align-middle" />}
              </p>
              <a href="#avis" className="mt-2 inline-block rounded-lg hover:underline">
                <NoteMoyenne avis={car.avis} size="md" />
              </a>
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-ink/10 bg-ink/10 sm:grid-cols-5">
              {specs.map(([dt, dd]) => (
                <div key={dt} className="bg-surface/80 p-4">
                  <dt className="text-sm text-muted">{dt}</dt>
                  <dd className="mt-1 font-semibold">{dd}</dd>
                </div>
              ))}
            </dl>

            {car.description && (
              <div className="mt-8 max-w-prose">
                <h2 className="font-stretch-semi-expanded text-xl font-bold tracking-tight">Le mot de l'agence</h2>
                <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/85">{car.description}</p>
              </div>
            )}

            <div className="mt-8">
              <h2 className="font-stretch-semi-expanded text-xl font-bold tracking-tight">Dates déjà prises</h2>
              {reservations.length === 0 ? (
                <p className="mt-3 text-muted">Aucune réservation à venir : la voiture est libre.</p>
              ) : (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {reservations.map((r) => (
                    <li
                      key={r.dateDebut}
                      className="inline-flex h-9 items-center gap-2 rounded-full border border-ink/15 px-3.5 text-sm"
                    >
                      <CalendarX2 className="size-4 text-muted" aria-hidden="true" />
                      {formatPeriode(r.dateDebut, r.dateFin)}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <section id="avis" aria-labelledby="titre-avis" className="mt-10 scroll-mt-24">
              <h2 id="titre-avis" className="font-stretch-semi-expanded text-xl font-bold tracking-tight">
                Avis des clients{reviewsReq.data?.nombre ? ` (${reviewsReq.data.nombre})` : ""}
              </h2>
              {reviewsReq.loading ? (
                <div className="mt-4 h-24 animate-pulse rounded-2xl bg-ink/8" aria-hidden="true" />
              ) : reviewsReq.error ? (
                <p role="alert" className={`${messageErreur} mt-4`}>
                  {reviewsReq.error}
                </p>
              ) : (
                <ReviewList reviews={reviewsReq.data?.reviews || []} />
              )}
            </section>
          </article>

          {/* ---------- Réservation ---------- */}
          <Card as="aside" aria-labelledby="titre-reserver" className="p-6 lg:sticky lg:top-24">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="titre-reserver" className="font-stretch-semi-expanded text-xl font-bold tracking-tight">
                Réserver
              </h2>
              <p>
                <span className="font-stretch-semi-expanded text-2xl font-extrabold tabular-nums">{formatNombre(car.prixParJour)} DT</span>
                <span className="text-sm text-muted"> / jour</span>
              </p>
            </div>

            <div className="mt-5">
              {user?.role === "client" && !user.profileComplete ? (
                // Règle métier : photo + CIN obligatoires avant de réserver (vérifiée aussi par l'API).
                <div className="space-y-3 rounded-xl border border-accent/40 bg-accent/10 p-4">
                  <p className="text-sm">
                    Avant votre première réservation, ajoutez <span className="font-semibold">une photo de profil et votre numéro de CIN</span>.
                    L'agence sait ainsi à qui elle confie la voiture.
                  </p>
                  <Button to="/profil" size="sm">
                    <UserRoundPen className="size-4" aria-hidden="true" />
                    Compléter mon profil
                  </Button>
                </div>
              ) : user?.role === "client" ? (
                <BookingForm
                  prixParJour={car.prixParJour}
                  reservations={reservations}
                  initialDates={initialDates}
                  onSubmit={handleBooking}
                />
              ) : user ? (
                <p className="rounded-xl bg-ink/5 p-4 text-sm text-muted">
                  Les réservations se font avec un compte client. Vous êtes connecté en tant que{" "}
                  {user.role === "agence" ? "agence" : "administrateur"}.
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted">Connectez-vous pour choisir vos dates et envoyer la demande à l'agence.</p>
                  <Button to="/login" state={{ from: location }} size="lg" className="w-full">
                    Se connecter pour réserver
                  </Button>
                  <Button to="/inscription" variant="secondary" className="w-full">
                    Créer un compte client
                  </Button>
                </div>
              )}
            </div>

            {car.owner?.telephone && (
              <p className="mt-6 flex items-center gap-2 border-t border-ink/10 pt-5 text-sm text-muted">
                <Phone className="size-4" aria-hidden="true" />
                {car.owner.nom} :{" "}
                <a href={`tel:${car.owner.telephone.replace(/\s/g, "")}`} className="font-semibold text-ink hover:underline">
                  {car.owner.telephone}
                </a>
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
