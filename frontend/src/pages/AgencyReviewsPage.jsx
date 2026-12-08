import { MessageSquareText, Search } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Stars from "../components/ui/Stars";
import Avatar from "../components/ui/Avatar";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton, { SkeletonRows } from "../components/ui/Skeleton";
import { Pagination, SearchInput } from "../components/ui/DataTable";
import Select from "../components/ui/Select";
import useListe from "../hooks/useListe";
import { formatDate, pluriel } from "../lib/format";
import { panneau } from "../styles";

const TRIS = [
  { value: "-createdAt", label: "Plus récents" },
  { value: "createdAt", label: "Plus anciens" },
  { value: "-note", label: "Meilleures notes" },
  { value: "note", label: "Moins bonnes notes" },
];

// Avis reçus par l'agence : résumé (moyenne + répartition des étoiles) et liste filtrable.
// Cliquer une ligne de la répartition filtre la liste sur cette note.
export default function AgencyReviewsPage() {
  const liste = useListe("/reviews/agence", { filtres: ["note"] });
  const { data, loading, error, reload, params } = liste;
  const resume = data?.resume;

  if (error && !data)
    return (
      <>
        <PageHeader titre="Avis reçus" />
        <ErrorState message={error} onRetry={reload} />
      </>
    );

  const max = resume ? Math.max(...resume.etoiles.map((e) => e.nombre), 1) : 1;

  return (
    <>
      <PageHeader titre="Avis reçus" description="Ce que vos clients disent de leurs locations." />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[20rem_1fr]">
        {/* Résumé */}
        <section aria-labelledby="titre-resume" className={`${panneau} p-5 lg:sticky lg:top-24`}>
          <h2 id="titre-resume" className="sr-only">Résumé des notes</h2>
          {!resume ? (
            <Skeleton className="h-56" />
          ) : (
            <>
              <p className="font-stretch-expanded text-5xl font-extrabold tabular-nums">
                {resume.nombre ? resume.moyenne.toLocaleString("fr-FR") : "—"}
                <span className="text-lg font-semibold text-muted"> / 5</span>
              </p>
              <Stars note={resume.moyenne} size="lg" className="mt-2" />
              <p className="mt-1 text-sm text-muted">{pluriel(resume.nombre, "avis", "avis")}</p>

              <ul className="mt-5 space-y-1" aria-label="Répartition des notes">
                {resume.etoiles.map((e) => {
                  const actif = params.note === String(e.note);
                  return (
                    <li key={e.note}>
                      <button
                        type="button"
                        aria-pressed={actif}
                        disabled={!e.nombre}
                        onClick={() => liste.setParam("note", actif ? "" : e.note)}
                        className={`flex h-9 w-full items-center gap-3 rounded-lg px-2 text-sm hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-50 ${actif ? "bg-ink/8 font-semibold" : ""}`}
                      >
                        <span className="w-16 text-left whitespace-nowrap">{pluriel(e.note, "étoile")}</span>
                        <span className="h-2 flex-1 rounded-full bg-ink/5" aria-hidden="true">
                          <span className="block h-full rounded-full bg-serie" style={{ width: `${(e.nombre / max) * 100}%` }} />
                        </span>
                        <span className="w-8 text-right tabular-nums text-muted">{e.nombre}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {params.note && (
                <Button variant="ghost" size="sm" className="mt-2" onClick={() => liste.setParam("note", "")}>
                  Voir toutes les notes
                </Button>
              )}
            </>
          )}
        </section>

        {/* Liste */}
        <section aria-label="Avis" className={panneau}>
          <div className="flex flex-col gap-3 border-b border-ink/10 p-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Client, voiture, commentaire…" className="sm:w-72" />
            <Select aria-label="Trier les avis" value={params.sort} onChange={(e) => liste.setSort(e.target.value)} options={TRIS} className="sm:w-52" />
          </div>
          {loading && !data ? (
            <table className="w-full">
              <tbody>
                <SkeletonRows lignes={4} colonnes={2} />
              </tbody>
            </table>
          ) : data.reviews.length === 0 ? (
            params.note || params.q ? (
              <EmptyState icon={Search} titre="Aucun avis ne correspond" action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer les filtres</Button>} />
            ) : (
              <EmptyState icon={MessageSquareText} titre="Pas encore d'avis" texte="Après chaque location terminée, le client peut noter la voiture. Les avis arriveront ici." />
            )
          ) : (
            <ul className={`divide-y divide-ink/5 ${loading ? "opacity-60" : ""}`}>
              {data.reviews.map((r) => (
                <li key={r._id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar user={r.client} size="sm" />
                      <div>
                        <p className="font-semibold">{r.client?.nom || "Compte supprimé"}</p>
                        <p className="text-xs text-muted">{formatDate(r.createdAt)}</p>
                      </div>
                    </div>
                    <Stars note={r.note} />
                  </div>
                  {r.commentaire ? <p className="mt-3 text-sm text-ink/90">« {r.commentaire} »</p> : <p className="mt-3 text-sm text-muted">Sans commentaire.</p>}
                  <p className="mt-2 text-xs text-muted">{r.car ? `${r.car.marque} ${r.car.modele}` : "Voiture supprimée"}</p>
                </li>
              ))}
            </ul>
          )}
          {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="avis" unites="avis" />}
        </section>
      </div>
    </>
  );
}
