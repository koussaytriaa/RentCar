import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { MessageSquareWarning, Plus } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Modal from "../components/ui/Modal";
import Select from "../components/ui/Select";
import CarCell from "../components/CarCell";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import { SkeletonRows } from "../components/ui/Skeleton";
import { FilterTabs, Pagination } from "../components/ui/DataTable";
import ComplaintForm from "../components/forms/ComplaintForm";
import useListe from "../hooks/useListe";
import useFetch from "../hooks/useFetch";
import { apiRequest } from "../lib/api";
import { formatDateHeure, formatPeriode } from "../lib/format";
import { panneau } from "../styles";

const FILTRES = [
  { value: "", label: "Toutes" },
  { value: "ouverte", label: "Ouvertes" },
  { value: "resolue", label: "Résolues" },
];

// Fenêtre « Nouvelle réclamation » : choisir la réservation, puis décrire le problème.
// Les réservations ne sont chargées qu'à l'ouverture de la fenêtre.
function NouvelleReclamation({ onEnvoyee, onCancel }) {
  const { data, loading, error } = useFetch("/bookings/mine?limit=50&sort=-dateDebut");
  const [bookingId, setBookingId] = useState("");
  const [erreur, setErreur] = useState("");

  const options = (data?.bookings || []).map((b) => ({
    value: b._id,
    label: `${b.car ? `${b.car.marque} ${b.car.modele}` : "Voiture supprimée"}, ${formatPeriode(b.dateDebut, b.dateFin)}`,
  }));

  async function envoyer(message) {
    if (!bookingId) {
      setErreur("Choisissez la réservation concernée.");
      throw new Error(""); // message vide : l'erreur s'affiche sous la liste, pas en double dans le formulaire

    }
    const { complaint } = await apiRequest("/complaints", { method: "POST", body: { booking: bookingId, message } });
    onEnvoyee(complaint);
  }

  if (error) return <ErrorState message={error} />;
  if (!loading && options.length === 0)
    return <EmptyState titre="Aucune réservation" texte="Une réclamation porte toujours sur une de vos réservations." />;

  return (
    <div className="space-y-5">
      <Select
        label="Réservation concernée"
        placeholder={loading ? "Chargement…" : "Choisir une réservation"}
        options={options}
        value={bookingId}
        onChange={(e) => {
          setBookingId(e.target.value);
          setErreur("");
        }}
        error={erreur}
        disabled={loading}
      />
      <ComplaintForm onSubmit={envoyer} onCancel={onCancel} />
    </div>
  );
}

export default function MyComplaintsPage() {
  const liste = useListe("/complaints/mine", { filtres: ["statut"] });
  const { data, loading, error, reload, params } = liste;
  const [nouvelle, setNouvelle] = useState(false);

  function envoyee() {
    setNouvelle(false);
    toast.success("Réclamation envoyée. L'équipe RentCar vous répondra ici.");
    if (params.statut || params.page > 1) liste.reinitialiser();
    else reload();
  }

  let contenu;
  if (error && !data) contenu = <ErrorState message={error} onRetry={reload} />;
  else if (loading && !data)
    contenu = (
      <table className="w-full">
        <tbody>
          <SkeletonRows lignes={3} colonnes={2} />
        </tbody>
      </table>
    );
  else if (data.complaints.length === 0)
    contenu = params.statut ? (
      <EmptyState titre="Aucune réclamation dans ce filtre" action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Voir toutes</Button>} />
    ) : (
      <EmptyState
        icon={MessageSquareWarning}
        titre="Aucune réclamation"
        texte="Un problème avec une location ? Signalez-le : l'équipe RentCar vous répond ici."
        action={<Button size="sm" onClick={() => setNouvelle(true)}>Nouvelle réclamation</Button>}
      />
    );
  else
    contenu = (
      <ul className={`divide-y divide-ink/5 ${loading ? "opacity-60" : ""}`}>
        {data.complaints.map((c) => (
          <li key={c._id} className="px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {c.booking ? (
                <Link to={`/client/reservations/${c.booking._id}`} className="min-w-0 rounded-lg hover:opacity-80">
                  <CarCell car={c.booking.car} detail={formatPeriode(c.booking.dateDebut, c.booking.dateFin)} />
                </Link>
              ) : (
                <span className="text-sm text-muted">Réservation supprimée</span>
              )}
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted">{formatDateHeure(c.createdAt)}</span>
                <Badge statut={c.statut} />
              </div>
            </div>
            <p className="mt-3 text-sm">{c.message}</p>
            {c.reponse ? (
              <p className="mt-3 rounded-lg bg-ok/10 p-3 text-sm">
                <span className="font-semibold">Réponse de RentCar : </span>
                {c.reponse}
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted">En attente de réponse.</p>
            )}
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <PageHeader
        titre="Mes réclamations"
        description="Les problèmes signalés et les réponses de l'équipe RentCar."
        actions={
          <Button onClick={() => setNouvelle(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Nouvelle réclamation
          </Button>
        }
      />
      <section className={panneau}>
        <div className="border-b border-ink/10 p-3">
          <FilterTabs options={FILTRES} value={params.statut} onChange={(v) => liste.setParam("statut", v)} label="Filtrer par statut" />
        </div>
        {contenu}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="réclamation" />}
      </section>

      <Modal open={nouvelle} onClose={() => setNouvelle(false)} title="Nouvelle réclamation" description="L'équipe RentCar lit chaque réclamation et vous répond ici.">
        {nouvelle && <NouvelleReclamation onEnvoyee={envoyee} onCancel={() => setNouvelle(false)} />}
      </Modal>
    </>
  );
}
