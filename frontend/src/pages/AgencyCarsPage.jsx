import { useMemo, useRef, useState } from "react";
import { CarFront, Pencil, Trash2 } from "lucide-react";
import AnimatedBackground from "../components/layout/AnimatedBackground";
import CarForm from "../components/forms/CarForm";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Modal from "../components/ui/Modal";
import useFetch from "../hooks/useFetch";
import { apiRequest } from "../lib/api";
import { firstCarImage } from "../lib/images";
import { formatPrix } from "../lib/format";
import { messageErreur, messageSucces, titrePage, titreSection, wrap } from "../styles";

const NOTE_STATUT = {
  en_attente: "En cours de vérification par l'équipe RentCar.",
  refusee: "Refusée : corrigez l'annonce et enregistrez-la pour la renvoyer en validation.",
  approuvee: "En ligne et réservable.",
};

export default function AgencyCarsPage() {
  const { data, setData, loading, error, reload } = useFetch("/cars/mine");
  const { data: optionsData } = useFetch("/cars/options");
  const [editingId, setEditingId] = useState(null);
  const [flash, setFlash] = useState("");
  const [aSupprimer, setASupprimer] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const formRef = useRef(null);

  const cars = useMemo(() => data?.cars || [], [data]);
  const editing = cars.find((c) => c._id === editingId) || null;
  const compte = useMemo(
    () => cars.reduce((acc, c) => ({ ...acc, [c.statut]: (acc[c.statut] || 0) + 1 }), {}),
    [cars]
  );

  // Un seul formulaire : PUT si on modifie, POST sinon. La liste est mise à jour localement.
  async function handleSubmit(payload) {
    if (editingId) {
      const { car } = await apiRequest(`/cars/${editingId}`, { method: "PUT", body: payload });
      setData((d) => ({ cars: d.cars.map((c) => (c._id === car._id ? car : c)) }));
      setEditingId(null);
      setFlash(`${car.marque} ${car.modele} enregistrée. Elle repasse en validation avant d'être remise en ligne.`);
    } else {
      const { car } = await apiRequest("/cars", { method: "POST", body: payload });
      setData((d) => ({ cars: [car, ...(d?.cars || [])] }));
      setFlash(`${car.marque} ${car.modele} envoyée en validation. Elle sera en ligne dès son approbation.`);
    }
  }

  function startEdit(car) {
    setEditingId(car._id);
    setFlash("");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await apiRequest(`/cars/${aSupprimer._id}`, { method: "DELETE" });
      setData((d) => ({ cars: d.cars.filter((c) => c._id !== aSupprimer._id) }));
      if (editingId === aSupprimer._id) setEditingId(null);
      setFlash(`${aSupprimer.marque} ${aSupprimer.modele} supprimée.`);
      setASupprimer(null);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="relative">
      <AnimatedBackground strength="fort" />
      <div className={`${wrap} pt-28 pb-20`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className={titrePage}>Ma flotte</h1>
            <p className="mt-2 text-muted">
              {cars.length > 0
                ? `${compte.approuvee || 0} en ligne, ${compte.en_attente || 0} en validation, ${compte.refusee || 0} refusée${(compte.refusee || 0) > 1 ? "s" : ""}.`
                : "Ajoutez vos voitures : elles sont vérifiées avant la mise en ligne."}
            </p>
          </div>
          <Button variant="secondary" to="/agence/reservations">
            Voir les demandes de réservation
          </Button>
        </div>

        {flash && (
          <p role="status" className={`${messageSucces} mt-6`}>
            {flash}
          </p>
        )}

        {/* grid-cols-1 = minmax(0, 1fr) : un titre long (tronqué) n'élargit pas la page sur téléphone. */}
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
          {/* ---------- Formulaire ---------- */}
          <section ref={formRef} aria-labelledby="titre-formulaire" className="scroll-mt-24 lg:sticky lg:top-24">
            <Card className="p-6 sm:p-7">
              <h2 id="titre-formulaire" className={titreSection}>
                {editing ? `Modifier ${editing.marque} ${editing.modele}` : "Ajouter une voiture"}
              </h2>
              {editing && (
                <p className="mt-1 text-sm text-muted">Après enregistrement, l'annonce repasse en validation.</p>
              )}
              <div className="mt-6">
                <CarForm
                  key={editingId || "nouvelle"}
                  car={editing}
                  options={optionsData?.options}
                  onSubmit={handleSubmit}
                  onUpload={(photos) => apiRequest("/uploads/cars", { method: "POST", body: photos })}
                  onCancel={() => setEditingId(null)}
                />
              </div>
            </Card>
          </section>

          {/* ---------- Liste ---------- */}
          <section aria-labelledby="titre-liste">
            <h2 id="titre-liste" className={titreSection}>
              Mes voitures ({cars.length})
            </h2>
            {loading ? (
              <ul className="mt-5 space-y-4" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="h-28 animate-pulse rounded-2xl bg-ink/8" />
                ))}
              </ul>
            ) : error ? (
              <div className="mt-5 space-y-4">
                <p role="alert" className={messageErreur}>
                  {error}
                </p>
                <Button variant="secondary" onClick={reload}>
                  Réessayer
                </Button>
              </div>
            ) : cars.length === 0 ? (
              <div className="mt-5 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-ink/15 p-8">
                <CarFront className="size-8 text-muted" aria-hidden="true" />
                <p className="font-stretch-semi-expanded text-lg font-bold">Aucune voiture pour l'instant.</p>
                <p className="text-muted">Remplissez le formulaire : votre première annonce part en validation.</p>
              </div>
            ) : (
              <ul className="mt-5 space-y-4">
                {cars.map((car) => {
                  const image = firstCarImage(car);
                  const actif = car._id === editingId;
                  return (
                    <Card
                      as="li"
                      key={car._id}
                      className={`flex gap-4 p-4 transition-colors ${actif ? "border-accent/60" : ""}`}
                    >
                      <div className="aspect-[3/2] w-28 shrink-0 self-start overflow-hidden rounded-xl bg-ink/5 sm:w-36">
                        {image ? (
                          <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <div className="grid h-full place-items-center text-muted">
                            <CarFront className="size-7" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <h3 className="truncate font-stretch-semi-expanded text-lg font-bold tracking-tight">
                            {car.marque} {car.modele}
                          </h3>
                          <Badge statut={car.statut} />
                        </div>
                        <p className="mt-1 text-sm text-ink/75">
                          {car.ville}, {car.annee}, {formatPrix(car.prixParJour)} par jour
                        </p>
                        <p className="mt-1 text-sm text-muted">{NOTE_STATUT[car.statut]}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button variant="secondary" size="sm" onClick={() => startEdit(car)}>
                            <Pencil className="size-4" aria-hidden="true" />
                            Modifier
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              setDeleteError("");
                              setASupprimer(car);
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                            Supprimer
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <Modal
        open={Boolean(aSupprimer)}
        onClose={() => setASupprimer(null)}
        title="Supprimer cette voiture ?"
        description={aSupprimer ? `${aSupprimer.marque} ${aSupprimer.modele}` : undefined}
      >
        <p className="text-ink/85">
          L'annonce disparaît du catalogue. Une voiture avec des réservations en cours ne peut pas être supprimée.
        </p>
        {deleteError && <p role="alert" className={`${messageErreur} mt-4`}>{deleteError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setASupprimer(null)}>
            Garder la voiture
          </Button>
          <Button variant="danger" loading={deleting} onClick={confirmDelete}>
            Supprimer la voiture
          </Button>
        </div>
      </Modal>
    </div>
  );
}
