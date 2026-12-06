import { useMemo, useState } from "react";
import Input from "../ui/Input";
import Select from "../ui/Select";
import Button from "../ui/Button";
import { carImageUrl } from "../../lib/images";
import { messageErreur } from "../../styles";

const VIDE = {
  marque: "",
  modele: "",
  annee: "",
  prixParJour: "",
  ville: "",
  carburant: "",
  boite: "",
  places: "5",
  images: "",
  description: "",
};

const ANNEE_MAX = new Date().getFullYear() + 1;
// Une URL https:// ou une photo du catalogue RentCar (/cars/<nom>.webp, déjà dans le site).
const isImageUrl = (url) => /^https?:\/\/\S+$/i.test(url) || Boolean(carImageUrl(url));

const toForm = (car) =>
  car
    ? {
        ...VIDE,
        ...car,
        annee: String(car.annee),
        prixParJour: String(car.prixParJour),
        places: String(car.places),
        images: (car.images || []).join("\n"),
      }
    : VIDE;

const imageList = (text) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function validate(d) {
  const errors = {};
  if (!d.marque.trim()) errors.marque = "Indiquez la marque.";
  if (!d.modele.trim()) errors.modele = "Indiquez le modèle.";
  const annee = Number(d.annee);
  if (!Number.isInteger(annee) || annee < 1990 || annee > ANNEE_MAX)
    errors.annee = `Entre 1990 et ${ANNEE_MAX}.`;
  const prix = Number(d.prixParJour);
  if (!d.prixParJour || !Number.isFinite(prix) || prix < 1 || prix > 10000)
    errors.prixParJour = "Entre 1 et 10 000 DT.";
  if (!d.ville.trim()) errors.ville = "Indiquez la ville de prise en charge.";
  if (!d.carburant) errors.carburant = "Choisissez un carburant.";
  if (!d.boite) errors.boite = "Choisissez une boîte.";
  const places = Number(d.places);
  if (!Number.isInteger(places) || places < 1 || places > 9) errors.places = "Entre 1 et 9.";
  const images = imageList(d.images);
  if (images.length > 6) errors.images = "6 images maximum.";
  else if (!images.every(isImageUrl)) errors.images = "Une adresse https:// valide par ligne.";
  if (d.description.length > 1500) errors.description = "1500 caractères maximum.";
  return errors;
}

// Un seul formulaire pour créer ET modifier (car fourni = modification).
// La page passe une `key` différente pour le remettre à zéro.
export default function CarForm({ car, options, onSubmit, onCancel }) {
  const [data, setData] = useState(() => toForm(car));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = Boolean(car);

  const apercus = useMemo(
    () => imageList(data.images).filter(isImageUrl).map(carImageUrl).filter(Boolean).slice(0, 6),
    [data.images]
  );

  const update = (e) => {
    const { name, value } = e.target;
    setData((d) => ({ ...d, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length) return;

    setServerError("");
    setSaving(true);
    try {
      await onSubmit({
        marque: data.marque.trim(),
        modele: data.modele.trim(),
        annee: Number(data.annee),
        prixParJour: Number(data.prixParJour),
        ville: data.ville.trim(),
        carburant: data.carburant,
        boite: data.boite,
        places: Number(data.places),
        images: imageList(data.images),
        description: data.description.trim(),
      });
      if (!editing) setData(VIDE);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Marque" name="marque" value={data.marque} onChange={update} error={errors.marque} placeholder="Peugeot" />
        <Input label="Modèle" name="modele" value={data.modele} onChange={update} error={errors.modele} placeholder="208" />
      </div>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
        <Input label="Année" name="annee" type="number" inputMode="numeric" min="1990" max={ANNEE_MAX} value={data.annee} onChange={update} error={errors.annee} />
        <Input label="Prix par jour (DT)" name="prixParJour" type="number" inputMode="decimal" min="1" value={data.prixParJour} onChange={update} error={errors.prixParJour} />
        <Input label="Places" name="places" type="number" inputMode="numeric" min="1" max="9" value={data.places} onChange={update} error={errors.places} className="col-span-2 sm:col-span-1" />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Input label="Ville" name="ville" list="villes-connues" value={data.ville} onChange={update} error={errors.ville} placeholder="Tunis" />
        <datalist id="villes-connues">
          {(options?.villes || []).map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        <Select label="Carburant" name="carburant" value={data.carburant} onChange={update} error={errors.carburant} placeholder="Choisir" options={options?.carburants || []} />
        <Select label="Boîte" name="boite" value={data.boite} onChange={update} error={errors.boite} placeholder="Choisir" options={options?.boites || []} />
      </div>
      <Input
        as="textarea"
        label="Photos"
        name="images"
        rows={3}
        value={data.images}
        onChange={update}
        error={errors.images}
        hint="Une adresse d'image par ligne (https://…), 6 au maximum."
        placeholder="https://exemple.com/ma-voiture.jpg"
      />
      {apercus.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Aperçu des photos">
          {apercus.map((src) => (
            <li key={src} className="h-16 w-24 overflow-hidden rounded-lg border border-ink/10 bg-ink/5">
              <img src={src} alt="" className="h-full w-full object-cover" />
            </li>
          ))}
        </ul>
      )}
      <Input
        as="textarea"
        label="Description"
        name="description"
        rows={4}
        value={data.description}
        onChange={update}
        error={errors.description}
        hint={`${data.description.length} / 1500`}
        placeholder="Équipements, conditions (âge minimum, caution)…"
      />

      {serverError && (
        <p role="alert" className={messageErreur}>
          {serverError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        {editing && (
          <Button variant="ghost" onClick={onCancel}>
            Annuler la modification
          </Button>
        )}
        <Button type="submit" loading={saving}>
          {editing ? "Enregistrer et renvoyer en validation" : "Publier la voiture"}
        </Button>
      </div>
    </form>
  );
}
