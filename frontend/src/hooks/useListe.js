import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import useFetch from "./useFetch";
import { avecParams } from "../lib/api";

// Liste paginée côté serveur (tous les tableaux du site).
// Les paramètres (page, tri, recherche, filtres) vivent dans l'URL :
//   /agence/reservations?statut=en_attente&page=2&sort=-prixTotal
// → un lien (notification, tuile) ouvre la liste déjà filtrée, et le bouton
//   « précédent » du navigateur revient au filtre d'avant.
//
//   const liste = useListe("/bookings/mine", { filtres: ["statut"], tri: "-createdAt" });
//   liste.data, liste.loading, liste.params.statut, liste.setParam("statut", "confirmee")
//
// defauts : valeur d'un filtre absent de l'URL. Ex. { statut: "ouverte" } : la page s'ouvre
// sur les réclamations ouvertes, et « Toutes » s'écrit ?statut= (valeur vide explicite).
export default function useListe(path, { filtres = [], tri = "-createdAt", limite = 10, defauts = {} } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo(() => {
    const p = {
      page: Number(searchParams.get("page")) || 1,
      sort: searchParams.get("sort") || tri,
      q: searchParams.get("q") || "",
      limit: limite,
    };
    for (const f of filtres) p[f] = searchParams.has(f) ? searchParams.get(f) : defauts[f] || "";
    return p;
    // filtres et defauts sont des constantes écrites dans la page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, tri, limite]);

  const fetch = useFetch(path ? avecParams(path, params) : null);

  // Change un paramètre ; tout changement autre que la page revient à la page 1.
  // La valeur par défaut n'est pas écrite dans l'URL (adresse plus courte).
  const setParam = useCallback(
    (cle, valeur) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const v = valeur === undefined || valeur === null ? "" : String(valeur);
          if (v === (defauts[cle] || "")) next.delete(cle);
          else next.set(cle, v);
          if (cle !== "page") next.delete("page");
          return next;
        },
        { replace: cle === "q" } // la frappe dans la recherche ne remplit pas l'historique
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setSearchParams]
  );

  const setPage = useCallback((page) => setParam("page", page > 1 ? page : ""), [setParam]);
  const setSort = useCallback((sort) => setParam("sort", sort === tri ? "" : sort), [setParam, tri]);
  const reinitialiser = useCallback(() => setSearchParams({}), [setSearchParams]);

  return { ...fetch, params, setParam, setPage, setSort, reinitialiser };
}
