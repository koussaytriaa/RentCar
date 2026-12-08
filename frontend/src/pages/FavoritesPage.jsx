import toast from "react-hot-toast";
import { Heart, Search, Trash2 } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import CarCard from "../components/CarCard";
import CarCell from "../components/CarCell";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton from "../components/ui/Skeleton";
import useFetch from "../hooks/useFetch";
import { apiRequest } from "../lib/api";
import { formatDate } from "../lib/format";
import { panneau } from "../styles";

// Favoris du client : les voitures encore au catalogue en cartes, les autres
// (retirées, agence suspendue...) dans une liste à part, avec un bouton « Retirer ».
export default function FavoritesPage() {
  const { data, setData, loading, error, reload } = useFetch("/favorites");

  async function retirer(car) {
    try {
      await apiRequest(`/favorites/${car._id}`, { method: "DELETE" });
      setData((d) => ({ ...d, favorites: d.favorites.filter((f) => f.car?._id !== car._id) }));
      toast.success(`${car.marque} ${car.modele} retirée des favoris.`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  const favoris = (data?.favorites || []).filter((f) => f.car);
  const disponibles = favoris.filter((f) => f.car.disponible);
  const retirees = favoris.filter((f) => !f.car.disponible);

  let contenu;
  if (error && !data) contenu = <ErrorState message={error} onRetry={reload} />;
  else if (loading && !data)
    contenu = (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-80 rounded-2xl" />
        ))}
      </div>
    );
  else if (favoris.length === 0)
    contenu = (
      <div className={panneau}>
        <EmptyState
          icon={Heart}
          titre="Aucun favori pour l'instant"
          texte="Touchez le cœur d'une voiture dans le catalogue pour la retrouver ici."
          action={
            <Button to="/accueil#voitures" size="sm">
              <Search className="size-4" aria-hidden="true" />
              Parcourir le catalogue
            </Button>
          }
        />
      </div>
    );
  else
    contenu = (
      <>
        {disponibles.length > 0 && (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {disponibles.map((f) => (
              <li key={f._id}>
                <CarCard car={f.car} favori onFavori={retirer} />
              </li>
            ))}
          </ul>
        )}
        {retirees.length > 0 && (
          <section aria-labelledby="titre-retirees" className={`${panneau} mt-8`}>
            <div className="border-b border-ink/10 px-5 py-4">
              <h2 id="titre-retirees" className="font-semibold">Plus disponibles</h2>
              <p className="text-sm text-muted">Ces voitures ont quitté le catalogue : elles ne peuvent plus être réservées.</p>
            </div>
            <ul className="divide-y divide-ink/5">
              {retirees.map((f) => (
                <li key={f._id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <CarCell car={f.car} detail={`Ajoutée le ${formatDate(f.createdAt)}`} />
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge tone="muted" className="hidden sm:inline-flex">Indisponible</Badge>
                    <Button variant="ghost" size="sm" onClick={() => retirer(f.car)}>
                      <Trash2 className="size-4" aria-hidden="true" />
                      Retirer
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </>
    );

  return (
    <>
      <PageHeader
        titre="Favoris"
        description={favoris.length ? `${favoris.length} voiture${favoris.length > 1 ? "s" : ""} mise${favoris.length > 1 ? "s" : ""} de côté.` : "Les voitures que vous avez mises de côté."}
      />
      {contenu}
    </>
  );
}
