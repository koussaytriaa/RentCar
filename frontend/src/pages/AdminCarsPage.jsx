import { useState } from "react";
import toast from "react-hot-toast";
import { CarFront, Check, ExternalLink, RotateCcw, Search, Trash2, X } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import ActionIcone from "../components/ui/ActionIcone";
import { VerifiedBadge } from "../components/ui/Avatar";
import CarCell from "../components/CarCell";
import EmptyState from "../components/ui/EmptyState";
import DataTable, { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { apiRequest } from "../lib/api";
import { formatPrix, formatRelatif, pluriel } from "../lib/format";
import { panneau } from "../styles";

const FILTRES = [
  { value: "", label: "Toutes", compteur: "total" },
  { value: "en_attente", label: "En attente" },
  { value: "approuvee", label: "Approuvées" },
  { value: "refusee", label: "Refusées" },
];

const APRES_MODERATION = {
  approuvee: "approuvée : elle est en ligne.",
  refusee: "refusée : l'agence est prévenue.",
  en_attente: "remise en attente.",
};

export default function AdminCarsPage() {
  const liste = useListe("/admin/cars", { filtres: ["statut"], tri: "-updatedAt" });
  const { data, setData, params } = liste;
  const [aSupprimer, setASupprimer] = useState(null);

  // Modère une annonce. Si elle ne correspond plus au filtre affiché, elle quitte la liste.
  async function moderer(car, statut) {
    try {
      const { car: maj } = await apiRequest(`/admin/cars/${car._id}/statut`, { method: "PATCH", body: { statut } });
      setData((d) => {
        const compteurs = { ...d.compteurs, [car.statut]: d.compteurs[car.statut] - 1, [statut]: d.compteurs[statut] + 1 };
        const cars =
          params.statut && params.statut !== statut
            ? d.cars.filter((c) => c._id !== car._id)
            : d.cars.map((c) => (c._id === car._id ? { ...c, statut: maj.statut, updatedAt: maj.updatedAt } : c));
        return { ...d, cars, compteurs, total: cars.length < d.cars.length ? d.total - 1 : d.total };
      });
      toast.success(`${car.marque} ${car.modele} ${APRES_MODERATION[statut]}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function supprimer() {
    const { demandesRefusees } = await apiRequest(`/admin/cars/${aSupprimer._id}`, { method: "DELETE" });
    toast.success(
      `${aSupprimer.marque} ${aSupprimer.modele} supprimée.` +
        (demandesRefusees ? ` ${pluriel(demandesRefusees, "demande en attente refusée", "demandes en attente refusées")}.` : "")
    );
    liste.reload();
  }

  const colonnes = [
    { cle: "voiture", titre: "Voiture", tri: "marque", rendu: (c) => <CarCell car={c} detail={`${c.ville}, ${c.annee}`} /> },
    {
      cle: "agence",
      titre: "Agence",
      className: "hidden md:table-cell",
      rendu: (c) =>
        c.owner ? (
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium">{c.owner.nom}</span>
            {c.owner.verified && <VerifiedBadge compact />}
            {c.owner.suspendu && <Badge tone="danger">Suspendue</Badge>}
          </span>
        ) : (
          <span className="text-muted">Agence supprimée</span>
        ),
    },
    { cle: "prix", titre: "Prix / jour", tri: "prixParJour", align: "right", className: "hidden sm:table-cell", rendu: (c) => <span className="whitespace-nowrap">{formatPrix(c.prixParJour)}</span> },
    { cle: "statut", titre: "Statut", tri: "statut", rendu: (c) => <Badge statut={c.statut} /> },
    { cle: "maj", titre: "Modifiée", tri: "updatedAt", className: "hidden lg:table-cell", rendu: (c) => <span className="whitespace-nowrap text-muted">{formatRelatif(c.updatedAt)}</span> },
    {
      cle: "actions",
      titre: <span className="sr-only">Actions</span>,
      align: "right",
      rendu: (c) => {
        const nom = `${c.marque} ${c.modele}`;
        return (
          <div className="flex justify-end gap-1">
            {c.statut !== "approuvee" && <ActionIcone label={`Approuver ${nom}`} icon={Check} onClick={() => moderer(c, "approuvee")} />}
            {c.statut !== "refusee" && <ActionIcone label={`Refuser ${nom}`} icon={X} danger onClick={() => moderer(c, "refusee")} />}
            {c.statut !== "en_attente" && <ActionIcone label={`Remettre ${nom} en attente`} icon={RotateCcw} onClick={() => moderer(c, "en_attente")} />}
            {c.statut === "approuvee" && <ActionIcone label={`Voir l'annonce de ${nom}`} icon={ExternalLink} to={`/voitures/${c._id}`} />}
            <ActionIcone label={`Supprimer ${nom}`} icon={Trash2} danger onClick={() => setASupprimer(c)} />
          </div>
        );
      },
    },
  ];

  const filtre = params.statut || params.q;

  return (
    <>
      <PageHeader titre="Voitures" description="Validez les annonces des agences avant leur mise en ligne." />

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs options={FILTRES} value={params.statut} onChange={(v) => liste.setParam("statut", v)} compteurs={data?.compteurs} label="Filtrer par statut" />
          <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Voiture, ville, agence…" className="lg:w-72" />
        </div>
        <DataTable
          caption="Voitures de toutes les agences"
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
                icon={params.statut === "en_attente" && !params.q ? Check : Search}
                titre={params.statut === "en_attente" && !params.q ? "Aucune annonce à valider" : "Aucune voiture ne correspond"}
                action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Voir toutes les voitures</Button>}
              />
            ) : (
              <EmptyState icon={CarFront} titre="Aucune voiture" texte="Les annonces des agences apparaîtront ici." />
            )
          }
        />
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="voiture" />}
      </section>

      <ConfirmDialog open={Boolean(aSupprimer)} onClose={() => setASupprimer(null)} onConfirm={supprimer} titre="Supprimer cette voiture ?" libelle="Supprimer la voiture" danger>
        {aSupprimer && (
          <p>
            {aSupprimer.marque} {aSupprimer.modele} ({aSupprimer.owner?.nom || "agence supprimée"}) disparaît du catalogue. Les demandes en attente sont
            refusées. Impossible si une location confirmée est en cours ou à venir.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
