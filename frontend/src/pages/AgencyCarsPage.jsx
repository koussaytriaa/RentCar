import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { CarFront, ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Modal from "../components/ui/Modal";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import ActionIcone from "../components/ui/ActionIcone";
import { NoteMoyenne } from "../components/ui/Stars";
import CarCell from "../components/CarCell";
import CarForm from "../components/forms/CarForm";
import EmptyState from "../components/ui/EmptyState";
import DataTable, { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import useFetch from "../hooks/useFetch";
import { apiRequest } from "../lib/api";
import { formatPrix } from "../lib/format";
import { panneau } from "../styles";

const FILTRES = [
  { value: "", label: "Toutes", compteur: "tous" },
  { value: "approuvee", label: "En ligne" },
  { value: "en_attente", label: "En validation" },
  { value: "refusee", label: "Refusées" },
];

// Libellé du statut vu par l'agence (le badge « Approuvée » veut dire « en ligne »).
const LIBELLE_STATUT = { approuvee: "En ligne", en_attente: "En validation", refusee: "Refusée" };

export default function AgencyCarsPage() {
  const liste = useListe("/cars/mine", { filtres: ["statut"] });
  const { data, params } = liste;
  const { data: optionsData } = useFetch("/cars/options");
  const [searchParams, setSearchParams] = useSearchParams();
  const [edition, setEdition] = useState(null); // voiture modifiée
  const [aSupprimer, setASupprimer] = useState(null);

  // ?nouvelle=1 (bouton « Ajouter une voiture » de l'accueil) ouvre directement le formulaire.
  const creation = searchParams.get("nouvelle") === "1";
  const formulaireOuvert = creation || Boolean(edition);

  function fermer() {
    setEdition(null);
    if (creation)
      setSearchParams((p) => {
        const n = new URLSearchParams(p);
        n.delete("nouvelle");
        return n;
      });
  }
  const ouvrirCreation = () => setSearchParams((p) => new URLSearchParams([...p, ["nouvelle", "1"]]));

  // Un seul formulaire : PUT si on modifie, POST sinon. Puis on recharge la page de la liste.
  async function enregistrer(payload) {
    if (edition) {
      const { car } = await apiRequest(`/cars/${edition._id}`, { method: "PUT", body: payload });
      toast.success(`${car.marque} ${car.modele} enregistrée. Elle repasse en validation.`);
    } else {
      const { car } = await apiRequest("/cars", { method: "POST", body: payload });
      toast.success(`${car.marque} ${car.modele} envoyée en validation.`);
    }
    fermer();
    liste.reload();
  }

  async function supprimer() {
    await apiRequest(`/cars/${aSupprimer._id}`, { method: "DELETE" });
    toast.success(`${aSupprimer.marque} ${aSupprimer.modele} supprimée.`);
    liste.reload();
  }

  const colonnes = [
    {
      cle: "voiture",
      titre: "Voiture",
      tri: "marque",
      rendu: (c) => <CarCell car={c} detail={`${c.ville}, ${c.annee}`} />,
    },
    { cle: "prix", titre: "Prix / jour", tri: "prixParJour", align: "right", rendu: (c) => <span className="font-semibold whitespace-nowrap">{formatPrix(c.prixParJour)}</span> },
    { cle: "statut", titre: "Statut", tri: "statut", rendu: (c) => <Badge statut={c.statut}>{LIBELLE_STATUT[c.statut]}</Badge> },
    { cle: "locations", titre: "Locations", align: "right", className: "hidden md:table-cell", rendu: (c) => <span className="tabular-nums">{c.locations}</span> },
    { cle: "revenu", titre: "Revenu", align: "right", className: "hidden md:table-cell", rendu: (c) => <span className="tabular-nums whitespace-nowrap">{formatPrix(c.revenu)}</span> },
    { cle: "note", titre: "Note", className: "hidden xl:table-cell", rendu: (c) => <NoteMoyenne avis={c.avis} /> },
    {
      cle: "actions",
      titre: <span className="sr-only">Actions</span>,
      align: "right",
      rendu: (c) => (
        <div className="flex justify-end gap-1">
          {c.statut === "approuvee" && <ActionIcone label="Voir l'annonce publique" icon={ExternalLink} to={`/voitures/${c._id}`} />}
          <ActionIcone label={`Modifier ${c.marque} ${c.modele}`} icon={Pencil} onClick={() => setEdition(c)} />
          <ActionIcone label={`Supprimer ${c.marque} ${c.modele}`} icon={Trash2} danger onClick={() => setASupprimer(c)} />
        </div>
      ),
    },
  ];

  const filtre = params.statut || params.q;
  const refusees = data?.compteurs?.refusee || 0;

  return (
    <>
      <PageHeader
        titre="Mes voitures"
        description="Chaque annonce est vérifiée par l'équipe RentCar avant sa mise en ligne."
        actions={
          <Button onClick={ouvrirCreation}>
            <Plus className="size-4" aria-hidden="true" />
            Ajouter une voiture
          </Button>
        }
      />

      {refusees > 0 && params.statut !== "refusee" && (
        <p className="mb-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm">
          {refusees > 1 ? `${refusees} annonces ont été refusées.` : "Une annonce a été refusée."} Corrigez-la puis enregistrez-la pour la renvoyer en
          validation.{" "}
          <button type="button" onClick={() => liste.setParam("statut", "refusee")} className="font-semibold underline underline-offset-4">
            Voir les refusées
          </button>
        </p>
      )}

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs options={FILTRES} value={params.statut} onChange={(v) => liste.setParam("statut", v)} compteurs={data?.compteurs} label="Filtrer par statut" />
          <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Marque, modèle, ville…" className="lg:w-72" />
        </div>
        <DataTable
          caption="Mes voitures"
          colonnes={colonnes}
          lignes={data?.cars}
          loading={liste.loading}
          error={liste.error}
          onRetry={liste.reload}
          sort={params.sort}
          onSort={liste.setSort}
          vide={
            filtre ? (
              <EmptyState
                icon={Search}
                titre="Aucune voiture ne correspond"
                action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer les filtres</Button>}
              />
            ) : (
              <EmptyState
                icon={CarFront}
                titre="Aucune voiture pour l'instant"
                texte="Ajoutez votre première voiture : elle sera en ligne dès son approbation."
                action={<Button size="sm" onClick={ouvrirCreation}>Ajouter une voiture</Button>}
              />
            )
          }
        />
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="voiture" />}
      </section>

      <Modal
        open={formulaireOuvert}
        onClose={fermer}
        size="lg"
        title={edition ? `Modifier ${edition.marque} ${edition.modele}` : "Ajouter une voiture"}
        description={edition ? "Après enregistrement, l'annonce repasse en validation." : "L'annonce sera vérifiée par l'équipe RentCar avant sa mise en ligne."}
      >
        {formulaireOuvert && (
          <CarForm
            key={edition?._id || "nouvelle"}
            car={edition}
            options={optionsData?.options}
            onSubmit={enregistrer}
            onUpload={(photos) => apiRequest("/uploads/cars", { method: "POST", body: photos })}
            onCancel={fermer}
          />
        )}
      </Modal>

      <ConfirmDialog open={Boolean(aSupprimer)} onClose={() => setASupprimer(null)} onConfirm={supprimer} titre="Supprimer cette voiture ?" libelle="Supprimer la voiture" danger>
        {aSupprimer && (
          <p>
            {aSupprimer.marque} {aSupprimer.modele} disparaît du catalogue. Une voiture avec des réservations à venir ne peut pas être supprimée.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
