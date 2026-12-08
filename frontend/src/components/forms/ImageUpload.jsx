import { useEffect, useId, useRef, useState } from "react";
import { ImageUp } from "lucide-react";
import Button from "../ui/Button";
import { preparerPhoto, TYPES_PHOTO } from "../../lib/photos";

// Choix d'une image (photo de profil ou pièce d'identité) avec APERÇU avant l'envoi.
// L'image est réduite dans le navigateur (lib/photos.js), puis la page l'envoie (onUpload).
//   rendu(apercu) dessine l'aperçu : un avatar rond, une vignette de document...
export default function ImageUpload({ libelle, aide, maxMo = 3, onUpload, rendu, boutonLibelle = "Choisir une image" }) {
  const id = useId();
  const inputRef = useRef(null);
  const [fichier, setFichier] = useState(null); // { blob, nom }
  const [apercu, setApercu] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  // L'URL locale de l'aperçu est libérée quand on en change ou quand on quitte la page.
  useEffect(() => () => apercu && URL.revokeObjectURL(apercu), [apercu]);

  async function choisir(e) {
    const f = e.target.files?.[0];
    e.target.value = ""; // pour pouvoir rechoisir le même fichier
    if (!f) return;
    setErreur("");
    if (!TYPES_PHOTO.includes(f.type)) return setErreur("Formats acceptés : JPEG, PNG ou WebP.");
    try {
      const prete = await preparerPhoto(f);
      if (prete.blob.size > maxMo * 1024 * 1024) return setErreur(`L'image doit faire ${maxMo} Mo au maximum.`);
      setFichier(prete);
      setApercu(URL.createObjectURL(prete.blob));
    } catch (err) {
      setErreur(err.message);
    }
  }

  function annuler() {
    setFichier(null);
    setApercu("");
  }

  async function envoyer() {
    setEnvoi(true);
    setErreur("");
    try {
      await onUpload(fichier);
      annuler();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      {rendu(apercu)}
      <div className="min-w-0">
        {libelle && <p className="font-medium">{libelle}</p>}
        {aide && <p className="mt-0.5 text-sm text-muted">{aide}</p>}
        <input ref={inputRef} id={id} type="file" accept={TYPES_PHOTO.join(",")} onChange={choisir} className="sr-only" tabIndex={-1} />
        <div className="mt-3 flex flex-wrap gap-2">
          {fichier ? (
            <>
              <Button size="sm" loading={envoi} onClick={envoyer}>
                Enregistrer
              </Button>
              <Button size="sm" variant="ghost" onClick={annuler} disabled={envoi}>
                Annuler
              </Button>
            </>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>
              <ImageUp className="size-4" aria-hidden="true" />
              {boutonLibelle}
            </Button>
          )}
        </div>
        {fichier && <p className="mt-2 text-sm text-muted">Aperçu : vérifiez l'image puis enregistrez-la.</p>}
        {erreur && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {erreur}
          </p>
        )}
      </div>
    </div>
  );
}
