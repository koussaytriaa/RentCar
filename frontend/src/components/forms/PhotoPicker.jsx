import { useId, useRef, useState } from "react";
import { ImagePlus, Star, X } from "lucide-react";
import { carImageUrl } from "../../lib/images";
import { preparerPhoto, TYPES_PHOTO } from "../../lib/photos";
import { pluriel } from "../../lib/format";
import { label as labelClass } from "../../styles";

const MAX = 6;

// Photos de l'annonce, choisies sur l'ordinateur ou le téléphone (ou glissées ici).
// Chaque photo est réduite dans le navigateur puis envoyée aussitôt ; la page fournit
// l'appel API (onUpload). `onChange` reçoit une fonction (liste actuelle → nouvelle
// liste) : un envoi qui se termine n'efface pas une photo retirée entre-temps.
// La première photo est la photo principale (carte du catalogue).
export default function PhotoPicker({ value, onChange, onUpload, onBusyChange, error }) {
  const inputRef = useRef(null);
  const titreId = useId();
  const aideId = useId();
  const [enCours, setEnCours] = useState(0);
  const [message, setMessage] = useState("");
  const [survol, setSurvol] = useState(false);
  const restantes = MAX - value.length - enCours;

  async function ajouter(fichiers) {
    setMessage("");
    let liste = [...fichiers];
    let avertissement = "";
    if (liste.some((f) => !TYPES_PHOTO.includes(f.type))) {
      avertissement = "Seules les photos JPEG, PNG ou WebP sont acceptées ; les autres fichiers sont ignorés.";
      liste = liste.filter((f) => TYPES_PHOTO.includes(f.type));
    }
    if (liste.length > restantes) {
      avertissement = `${MAX} photos maximum : ${pluriel(Math.max(restantes, 0), "photo ajoutée", "photos ajoutées")} sur ${liste.length}.`;
      liste = liste.slice(0, Math.max(restantes, 0));
    }
    if (liste.length === 0) return setMessage(avertissement);

    setEnCours(liste.length);
    onBusyChange?.(true);
    try {
      const photos = await Promise.all(liste.map(preparerPhoto));
      const envoi = new FormData();
      for (const { blob, nom } of photos) envoi.append("photos", blob, nom);
      const { urls } = await onUpload(envoi);
      onChange((actuelles) => [...actuelles, ...urls].slice(0, MAX));
      setMessage(avertissement);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setEnCours(0);
      onBusyChange?.(false);
    }
  }

  const retirer = (url) => onChange((actuelles) => actuelles.filter((u) => u !== url));
  const mettreEnPremier = (url) => onChange((actuelles) => [url, ...actuelles.filter((u) => u !== url)]);

  const choisir = () => inputRef.current?.click();
  const deposer = (e) => {
    e.preventDefault();
    setSurvol(false);
    if (restantes > 0 && e.dataTransfer.files.length) ajouter(e.dataTransfer.files);
  };
  const glisser = {
    onDragOver: (e) => {
      e.preventDefault();
      if (!survol) setSurvol(true);
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setSurvol(false);
    },
    onDrop: deposer,
  };

  const alerte = error || message;
  const cadre = `rounded-xl border border-dashed transition-colors duration-150 ${
    survol ? "border-accent bg-accent/10" : "border-ink/20 hover:border-ink/40 hover:bg-ink/5"
  }`;

  return (
    <div role="group" aria-labelledby={titreId} aria-describedby={aideId}>
      <p id={titreId} className={labelClass}>
        Photos
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={TYPES_PHOTO.join(",")}
        multiple
        hidden
        tabIndex={-1}
        onChange={(e) => {
          if (e.target.files.length) ajouter(e.target.files);
          e.target.value = ""; // pour pouvoir choisir à nouveau le même fichier
        }}
      />

      {value.length === 0 && enCours === 0 ? (
        <button
          type="button"
          onClick={choisir}
          {...glisser}
          className={`flex w-full flex-col items-center justify-center gap-2 px-6 py-8 text-center ${cadre}`}
        >
          <ImagePlus className="size-7 text-accent-ink" aria-hidden="true" />
          <span className="font-semibold">Ajouter des photos</span>
          <span className="text-sm text-muted">Depuis votre ordinateur ou votre téléphone, ou glissez-les ici.</span>
        </button>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" {...glisser}>
          {value.map((url, i) => (
            <li key={url} className="relative aspect-[3/2] overflow-hidden rounded-xl border border-ink/10 bg-ink/5">
              {carImageUrl(url) ? (
                <img src={carImageUrl(url)} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
              ) : (
                <span className="grid h-full place-items-center text-xs text-muted">Photo indisponible</span>
              )}
              {i === 0 ? (
                <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/65 px-2 py-0.5 text-xs font-semibold text-white">
                  Principale
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => mettreEnPremier(url)}
                  aria-label={`Choisir la photo ${i + 1} comme photo principale`}
                  className="absolute bottom-1.5 left-1.5 grid size-8 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/85"
                >
                  <Star className="size-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => retirer(url)}
                aria-label={`Retirer la photo ${i + 1}`}
                className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/85"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
          {Array.from({ length: enCours }, (_, i) => (
            <li
              key={`envoi-${i}`}
              className="grid aspect-[3/2] animate-pulse place-items-center rounded-xl bg-ink/8 text-xs text-muted"
            >
              Envoi…
            </li>
          ))}
          {restantes > 0 && (
            <li>
              <button
                type="button"
                onClick={choisir}
                className={`flex aspect-[3/2] w-full flex-col items-center justify-center gap-1 text-sm font-medium ${cadre}`}
              >
                <ImagePlus className="size-5 text-accent-ink" aria-hidden="true" />
                Ajouter
              </button>
            </li>
          )}
        </ul>
      )}

      {alerte ? (
        <p id={aideId} role="alert" className="mt-1.5 text-sm text-danger">
          {alerte}
        </p>
      ) : (
        <p id={aideId} className="mt-1.5 text-sm text-muted">
          JPEG, PNG ou WebP, {MAX} au maximum. La première est la photo principale de l'annonce.
        </p>
      )}
    </div>
  );
}
