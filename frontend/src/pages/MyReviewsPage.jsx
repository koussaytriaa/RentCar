import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { MessageSquareText, Star, Trash2 } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Stars from "../components/ui/Stars";
import CarCell from "../components/CarCell";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Skeleton";
import { Pagination } from "../components/ui/DataTable";
import ReviewForm from "../components/forms/ReviewForm";
import useListe from "../hooks/useListe";
import { createReview, deleteReview } from "../lib/api";
import { formatDate, formatPeriode } from "../lib/format";
import { panneau, titreSection } from "../styles";

// Mes avis : en haut les locations terminées à noter, puis les avis publiés.
export default function MyReviewsPage() {
  const liste = useListe("/reviews/mine");
  const { data, setData, loading, error, reload } = liste;
  const [aNoter, setANoter] = useState(null); // réservation en cours de notation
  const [aSupprimer, setASupprimer] = useState(null);

  async function publier({ note, commentaire }) {
    const { review } = await createReview({ booking: aNoter._id, note, commentaire });
    // La location quitte « À noter » et l'avis arrive en tête de liste.
    setData((d) => ({
      ...d,
      aNoter: d.aNoter.filter((b) => b._id !== aNoter._id),
      reviews: [{ ...review, car: aNoter.car }, ...d.reviews],
      total: d.total + 1,
    }));
    setANoter(null);
    toast.success("Merci pour votre avis !");
  }

  async function supprimer() {
    await deleteReview(aSupprimer._id);
    toast.success("Avis supprimé.");
    reload(); // la location redevient « à noter »
  }

  if (error && !data)
    return (
      <>
        <PageHeader titre="Mes avis" />
        <ErrorState message={error} onRetry={reload} />
      </>
    );

  return (
    <>
      <PageHeader titre="Mes avis" description="Vos notes aident les autres clients à choisir et les agences à s'améliorer." />

      {data?.aNoter?.length > 0 && (
        <section aria-labelledby="titre-a-noter" className={`${panneau} mb-6 p-5 sm:p-6`}>
          <h2 id="titre-a-noter" className={titreSection}>À noter</h2>
          <p className="mt-1 text-sm text-muted">Ces locations sont terminées. Comment se sont-elles passées ?</p>
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.aNoter.map((b) => (
              <li key={b._id} className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 p-3">
                <CarCell car={b.car} detail={formatPeriode(b.dateDebut, b.dateFin)} />
                <Button size="sm" onClick={() => setANoter(b)} aria-label={`Noter ${b.car.marque} ${b.car.modele}`}>
                  <Star className="size-4" aria-hidden="true" />
                  Noter
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="titre-publies" className={panneau}>
        <h2 id="titre-publies" className="border-b border-ink/10 px-5 py-4 font-semibold">
          Avis publiés
        </h2>
        {loading && !data ? (
          <table className="w-full">
            <tbody>
              <SkeletonRows lignes={3} colonnes={2} />
            </tbody>
          </table>
        ) : data.reviews.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            titre="Aucun avis publié"
            texte={data.aNoter.length ? "Notez une location terminée ci-dessus." : "Après votre première location, vous pourrez la noter ici."}
          />
        ) : (
          <ul className={`divide-y divide-ink/5 ${loading ? "opacity-60" : ""}`}>
            {data.reviews.map((r) => (
              <li key={r._id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <Link to={`/client/reservations/${r.booking}`} className="inline-block rounded-lg hover:opacity-80">
                    <CarCell car={r.car} detail={`Publié le ${formatDate(r.createdAt)}`} />
                  </Link>
                  <div className="mt-3">
                    <Stars note={r.note} />
                  </div>
                  {r.commentaire ? (
                    <p className="mt-1.5 text-sm text-ink/90">« {r.commentaire} »</p>
                  ) : (
                    <p className="mt-1.5 text-sm text-muted">Sans commentaire.</p>
                  )}
                </div>
                <Button variant="ghost" size="sm" onClick={() => setASupprimer(r)} className="self-start">
                  <Trash2 className="size-4" aria-hidden="true" />
                  Supprimer
                </Button>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="avis" unites="avis" />}
      </section>

      <Modal open={Boolean(aNoter)} onClose={() => setANoter(null)} title="Donner mon avis" description={aNoter?.car ? `${aNoter.car.marque} ${aNoter.car.modele}, ${formatPeriode(aNoter.dateDebut, aNoter.dateFin)}` : ""}>
        {aNoter && <ReviewForm key={aNoter._id} onSubmit={publier} onCancel={() => setANoter(null)} />}
      </Modal>
      <ConfirmDialog open={Boolean(aSupprimer)} onClose={() => setASupprimer(null)} onConfirm={supprimer} titre="Supprimer cet avis ?" libelle="Supprimer l'avis" danger>
        Il disparaîtra de la fiche de la voiture. Vous pourrez noter à nouveau cette location.
      </ConfirmDialog>
    </>
  );
}
