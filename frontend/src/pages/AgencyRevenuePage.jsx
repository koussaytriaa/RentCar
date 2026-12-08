import { useSearchParams } from "react-router-dom";
import { CalendarCheck, Receipt, Wallet } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/StatCard";
import Select from "../components/ui/Select";
import CarCell from "../components/CarCell";
import MonthlyChart from "../components/charts/MonthlyChart";
import EmptyState, { ErrorState } from "../components/ui/EmptyState";
import Skeleton, { SkeletonStats } from "../components/ui/Skeleton";
import useFetch from "../hooks/useFetch";
import { formatNombre, formatPrix, pluriel } from "../lib/format";
import { panneau, titreSection } from "../styles";

// Revenus de l'agence sur une année : chiffres clés, mois par mois, classement des voitures.
// Le revenu d'une location compte dans le mois de son départ (même règle que l'API).
export default function AgencyRevenuePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const annee = searchParams.get("annee") || "";
  const { data, loading, error, reload } = useFetch(`/dashboard/agence/revenus${annee ? `?annee=${annee}` : ""}`);

  const choixAnnee = data && (
    <Select
      label="Année"
      className="w-36"
      value={String(data.annee)}
      onChange={(e) => setSearchParams(e.target.value === String(new Date().getFullYear()) ? {} : { annee: e.target.value })}
      options={data.annees.map((a) => ({ value: String(a), label: String(a) }))}
    />
  );

  if (error && !data)
    return (
      <>
        <PageHeader titre="Revenus" />
        <ErrorState message={error} onRetry={reload} />
      </>
    );

  if (!data)
    return (
      <>
        <PageHeader titre="Revenus" description="Le chiffre d'affaires de vos locations confirmées." />
        <SkeletonStats nombre={3} />
        <Skeleton className="mt-6 h-96 rounded-2xl" />
      </>
    );

  const max = data.parVoiture[0]?.revenu || 0;
  const meilleur = data.serie.reduce((a, m) => (m.revenu > a.revenu ? m : a), data.serie[0]);

  return (
    <>
      <PageHeader titre="Revenus" description="Le chiffre d'affaires de vos locations confirmées, par mois de départ." actions={choixAnnee} />

      <div className={`space-y-6 ${loading ? "opacity-60" : ""}`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label={`Chiffre d'affaires ${data.annee}`} value={formatPrix(data.total)} icon={Wallet} />
          <StatCard label="Locations confirmées" value={formatNombre(data.locations)} icon={CalendarCheck} to="/agence/reservations?statut=confirmee" />
          <StatCard label="Panier moyen" value={formatPrix(data.panierMoyen)} detail="par location" icon={Receipt} />
        </div>

        <section aria-labelledby="titre-mois" className={`${panneau} p-5`}>
          <h2 id="titre-mois" className={titreSection}>Mois par mois</h2>
          <p className="mb-4 text-sm text-muted">
            {data.total ? `Meilleur mois : ${meilleur.mois} (${formatPrix(meilleur.revenu)}).` : "Aucune location confirmée sur cette année."}
          </p>
          <MonthlyChart
            data={data.serie}
            hauteur={300}
            series={[{ cle: "revenu", label: "Chiffre d'affaires", format: formatPrix }]}
            resume={`Chiffre d'affaires ${data.annee} : ${formatPrix(data.total)} au total.`}
          />
        </section>

        <section aria-labelledby="titre-voitures" className={panneau}>
          <div className="border-b border-ink/10 px-5 py-4">
            <h2 id="titre-voitures" className={titreSection}>Par voiture</h2>
            <p className="text-sm text-muted">Classées par chiffre d'affaires sur {data.annee}.</p>
          </div>
          {data.parVoiture.length === 0 ? (
            <EmptyState titre="Pas encore de location confirmée" texte="Le classement de vos voitures apparaîtra après vos premières locations." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Chiffre d'affaires par voiture en {data.annee}</caption>
                <thead>
                  <tr className="border-b border-ink/10 text-left text-muted">
                    <th scope="col" className="px-5 py-3 font-medium">Voiture</th>
                    <th scope="col" className="hidden px-4 py-3 text-right font-medium sm:table-cell">Locations</th>
                    <th scope="col" className="hidden px-4 py-3 text-right font-medium md:table-cell">Jours loués</th>
                    <th scope="col" className="px-5 py-3 font-medium">Chiffre d'affaires</th>
                  </tr>
                </thead>
                <tbody>
                  {data.parVoiture.map((v) => (
                    <tr key={v._id} className="border-b border-ink/5 last:border-0">
                      <td className="px-5 py-3">
                        <CarCell car={v.car} detail={<span className="sm:hidden">{pluriel(v.locations, "location")}</span>} />
                      </td>
                      <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{v.locations}</td>
                      <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{Math.round(v.jours)}</td>
                      {/* Barre proportionnelle au meilleur revenu + valeur écrite (lisible sans la barre). */}
                      <td className="w-1/2 px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-2.5 flex-1 rounded-full bg-ink/5" aria-hidden="true">
                            <div className="h-full rounded-full bg-serie" style={{ width: `${max ? (v.revenu / max) * 100 : 0}%` }} />
                          </div>
                          <span className="w-24 text-right font-semibold tabular-nums">{formatPrix(v.revenu)}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
