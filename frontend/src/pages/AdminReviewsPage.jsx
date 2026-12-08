import { useState } from "react";
import toast from "react-hot-toast";
import { MessageSquareText, Search, Trash2 } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Stars from "../components/ui/Stars";
import Avatar from "../components/ui/Avatar";
import ActionIcone from "../components/ui/ActionIcone";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import CarCell from "../components/CarCell";
import EmptyState from "../components/ui/EmptyState";
import DataTable, { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { deleteReview } from "../lib/api";
import { formatDate, pluriel } from "../lib/format";
import { panneau } from "../styles";

const NOTES = [
  { value: "", label: "Toutes" },
  ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: pluriel(n, "étoile") })),
];

// Modération des avis : l'admin lit et supprime un avis abusif.
export default function AdminReviewsPage() {
  const liste = useListe("/reviews", { filtres: ["note"] });
  const { data, params } = liste;
  const [aSupprimer, setASupprimer] = useState(null);

  async function supprimer() {
    await deleteReview(aSupprimer._id);
    toast.success(`Avis de ${aSupprimer.client?.nom || "ce client"} supprimé.`);
    liste.reload();
  }

  const colonnes = [
    {
      cle: "client",
      titre: "Client",
      rendu: (r) => (
        <span className="flex min-w-0 items-center gap-2">
          <Avatar user={r.client} size="sm" />
          <span className="truncate font-medium">{r.client?.nom || "Compte supprimé"}</span>
        </span>
      ),
    },
    { cle: "voiture", titre: "Voiture", className: "hidden lg:table-cell", rendu: (r) => <CarCell car={r.car} /> },
    { cle: "note", titre: "Note", tri: "note", rendu: (r) => <Stars note={r.note} /> },
    {
      cle: "commentaire",
      titre: "Commentaire",
      className: "hidden md:table-cell",
      rendu: (r) => (r.commentaire ? <p className="line-clamp-2 max-w-md text-ink/90">{r.commentaire}</p> : <span className="text-muted">Sans commentaire</span>),
    },
    { cle: "date", titre: "Date", tri: "createdAt", className: "hidden xl:table-cell", rendu: (r) => <span className="whitespace-nowrap text-muted">{formatDate(r.createdAt)}</span> },
    {
      cle: "actions",
      titre: <span className="sr-only">Actions</span>,
      align: "right",
      rendu: (r) => <ActionIcone label={`Supprimer l'avis de ${r.client?.nom || "ce client"}`} icon={Trash2} danger onClick={() => setASupprimer(r)} />,
    },
  ];

  const filtre = params.note || params.q;

  return (
    <>
      <PageHeader titre="Avis" description="Les avis publiés par les clients. Supprimez ceux qui ne respectent pas les règles." />

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs options={NOTES} value={params.note} onChange={(v) => liste.setParam("note", v)} label="Filtrer par note" />
          <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Client, voiture, commentaire…" className="lg:w-72" />
        </div>
        <DataTable
          caption="Avis des clients"
          colonnes={colonnes}
          lignes={data?.reviews}
          loading={liste.loading}
          error={liste.error}
          onRetry={liste.reload}
          sort={params.sort}
          onSort={liste.setSort}
          vide={
            filtre ? (
              <EmptyState icon={Search} titre="Aucun avis ne correspond" action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer les filtres</Button>} />
            ) : (
              <EmptyState icon={MessageSquareText} titre="Aucun avis publié" />
            )
          }
        />
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="avis" unites="avis" />}
      </section>

      <ConfirmDialog open={Boolean(aSupprimer)} onClose={() => setASupprimer(null)} onConfirm={supprimer} titre="Supprimer cet avis ?" libelle="Supprimer l'avis" danger>
        {aSupprimer && (
          <>
            <Stars note={aSupprimer.note} />
            {aSupprimer.commentaire && <p className="mt-2">« {aSupprimer.commentaire} »</p>}
            <p className="mt-3">L'avis disparaît de la fiche de la voiture et le client est prévenu.</p>
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
