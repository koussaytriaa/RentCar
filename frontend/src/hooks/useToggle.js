import { useCallback, useState } from "react";

// const [ouvert, basculer] = useToggle();  basculer() inverse, basculer(true|false) force.
export default function useToggle(initial = false) {
  const [valeur, setValeur] = useState(initial);
  const basculer = useCallback(
    (force) => setValeur((v) => (typeof force === "boolean" ? force : !v)),
    []
  );
  return [valeur, basculer];
}
