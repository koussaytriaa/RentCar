// Bloc gris qui pulse pendant le chargement, à la place du contenu réel
// (même taille : la page ne « saute » pas quand les données arrivent).
export default function Skeleton({ className = "" }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-ink/8 ${className}`} />;
}

// Lignes de tableau factices.
export function SkeletonRows({ lignes = 5, colonnes = 4 }) {
  return Array.from({ length: lignes }, (_, i) => (
    <tr key={i} className="border-b border-ink/5">
      {Array.from({ length: colonnes }, (_, j) => (
        <td key={j} className="px-4 py-4">
          <Skeleton className={`h-4 ${j === 0 ? "w-40" : "w-20"}`} />
        </td>
      ))}
    </tr>
  ));
}

// Rangée de tuiles de chiffres clés en chargement.
export function SkeletonStats({ nombre = 3 }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${nombre >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3"}`}>
      {Array.from({ length: nombre }, (_, i) => (
        <Skeleton key={i} className="h-32 rounded-2xl" />
      ))}
    </div>
  );
}
