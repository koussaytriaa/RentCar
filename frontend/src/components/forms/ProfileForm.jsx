import { useState } from "react";
import Input from "../ui/Input";
import Button from "../ui/Button";
import { messageErreur } from "../../styles";

// Mêmes règles que le serveur (user.controller.js) : le message s'affiche avant l'envoi.
const CIN_REGEX = /^\d{8}$/;
const PHONE_REGEX = /^\+?[0-9 ]{8,20}$/;
const REGISTRE_REGEX = /^[A-Za-z0-9/-]{6,20}$/;

function validate({ nom, telephone, adresse, cin, registreCommerce }, role) {
  const e = {};
  if (nom.trim().length < 2 || nom.trim().length > 80) e.nom = "Le nom doit contenir entre 2 et 80 caractères.";
  if (telephone.trim() && !PHONE_REGEX.test(telephone.trim()))
    e.telephone = "Numéro invalide : 8 chiffres minimum, par exemple +216 20 123 456.";
  if (role === "agence" && !telephone.trim()) e.telephone = "Le téléphone est obligatoire pour une agence.";
  if (adresse.trim().length > 200) e.adresse = "200 caractères maximum.";
  if (cin && !CIN_REGEX.test(cin)) e.cin = "Le numéro de CIN doit contenir exactement 8 chiffres.";
  if (role === "agence" && registreCommerce.trim() && !REGISTRE_REGEX.test(registreCommerce.trim()))
    e.registreCommerce = "6 à 20 caractères : lettres, chiffres, / ou -.";
  return e;
}

// Informations du profil. La page fait l'appel PUT /api/users/me (onSubmit).
export default function ProfileForm({ user, onSubmit }) {
  const [data, setData] = useState({
    nom: user.nom || "",
    telephone: user.telephone || "",
    adresse: user.adresse || "",
    cin: user.cin || "",
    registreCommerce: user.registreCommerce || "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const champ = (nom) => ({
    value: data[nom],
    error: errors[nom],
    onChange: (e) => {
      // CIN : on ne garde que les chiffres (8 au maximum).
      const valeur = nom === "cin" ? e.target.value.replace(/\D/g, "").slice(0, 8) : e.target.value;
      setData({ ...data, [nom]: valeur });
      if (errors[nom]) setErrors({ ...errors, [nom]: "" });
    },
  });

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(data, user.role);
    setErrors(found);
    if (Object.keys(found).length) return;
    setServerError("");
    setSubmitting(true);
    try {
      const payload = { nom: data.nom.trim(), telephone: data.telephone.trim(), adresse: data.adresse.trim(), cin: data.cin };
      if (user.role === "agence") payload.registreCommerce = data.registreCommerce.trim();
      await onSubmit(payload);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Input label="Nom complet" autoComplete="name" {...champ("nom")} className="sm:col-span-2" />
      <Input label="E-mail" value={user.email} disabled hint="L'adresse e-mail sert à vous connecter : elle ne se modifie pas." className="sm:col-span-2" />
      <Input label={user.role === "agence" ? "Téléphone" : "Téléphone (facultatif)"} type="tel" autoComplete="tel" placeholder="+216 20 123 456" {...champ("telephone")} />
      <Input
        label="Numéro de CIN"
        inputMode="numeric"
        autoComplete="off"
        placeholder="8 chiffres"
        hint={user.verified ? "Modifier le CIN retire le badge « vérifié »." : "Visible seulement par vous et l'administrateur."}
        {...champ("cin")}
      />
      <Input label="Adresse (facultatif)" autoComplete="street-address" placeholder="Rue, ville" {...champ("adresse")} className="sm:col-span-2" />
      {user.role === "agence" && (
        <Input
          label="Registre de commerce (RNE ou matricule fiscal)"
          placeholder="Ex. 1234567A"
          hint="Exigé pour un profil d'agence complet."
          {...champ("registreCommerce")}
          className="sm:col-span-2"
        />
      )}
      {serverError && (
        <p role="alert" className={`${messageErreur} sm:col-span-2`}>
          {serverError}
        </p>
      )}
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" loading={submitting}>
          Enregistrer les modifications
        </Button>
      </div>
    </form>
  );
}
