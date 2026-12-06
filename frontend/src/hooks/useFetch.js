import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

// Charge `path` au montage et à chaque changement de `path` (ou après reload()).
// Le drapeau `active` ignore la réponse d'une requête périmée (démontage ou
// nouvelle requête lancée entre-temps). `loading` se déduit : la dernière réponse
// reçue correspond-elle à la requête demandée ? Pendant un rechargement, les
// anciennes données restent affichées.
export default function useFetch(path) {
  const [version, setVersion] = useState(0);
  const key = path ? `${path}#${version}` : null;
  const [state, setState] = useState({ key: null, data: null, error: "" });

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    apiRequest(path)
      .then((result) => {
        if (active) setState({ key, data: result, error: "" });
      })
      .catch((err) => {
        if (active) setState((s) => ({ key, data: s.data, error: err.message }));
      });
    return () => {
      active = false;
    };
  }, [path, key]);

  const loading = Boolean(key) && state.key !== key;

  // Mise à jour locale après un POST/PUT/PATCH/DELETE (même signature que setState).
  const setData = useCallback(
    (update) => setState((s) => ({ ...s, data: typeof update === "function" ? update(s.data) : update })),
    []
  );
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { data: state.data, setData, loading, error: loading ? "" : state.error, reload };
}
