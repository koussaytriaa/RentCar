import { useState } from "react";
import toast from "react-hot-toast";
import { Check, Circle, FileImage, ShieldCheck, Trash2 } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Avatar, { VerifiedBadge } from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Skeleton from "../components/ui/Skeleton";
import { ErrorState } from "../components/ui/EmptyState";
import ProfileForm from "../components/forms/ProfileForm";
import PasswordForm from "../components/forms/PasswordForm";
import ImageUpload from "../components/forms/ImageUpload";
import { RoleBadge } from "../components/layout/UserMenu";
import useFetch from "../hooks/useFetch";
import useAuth from "../hooks/useAuth";
import { apiRequest, imagePrivee } from "../lib/api";
import { formatDate } from "../lib/format";
import { panneau, titreSection } from "../styles";

// Un fichier préparé ({ blob, nom }) → FormData avec le bon nom de champ.
const formulaire = (champ, { blob, nom }) => {
  const fd = new FormData();
  fd.append(champ, blob, nom);
  return fd;
};

// Ce qu'il manque pour un profil complet (la règle exacte est vérifiée par le serveur).
function etapes(u) {
  const liste = [
    { fait: Boolean(u.photo), label: "Photo de profil" },
    { fait: Boolean(u.cin), label: "Numéro de CIN" },
  ];
  if (u.role === "agence") liste.push({ fait: Boolean(u.registreCommerce), label: "Registre de commerce" });
  return liste;
}

function Section({ titre, description, children }) {
  return (
    <section className={`${panneau} p-5 sm:p-6`}>
      <h2 className={titreSection}>{titre}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function ProfilePage() {
  const { updateUser } = useAuth();
  const { data, setData, loading, error, reload } = useFetch("/users/me");
  const [piece, setPiece] = useState(""); // URL locale de la pièce affichée dans la modale

  const user = data?.user;

  // Chaque action renvoie le profil à jour : on met à jour la page ET la barre du haut.
  const appliquer = (u, message) => {
    setData({ user: u });
    updateUser(u);
    if (message) toast.success(message);
  };

  async function enregistrerProfil(payload) {
    const { user: u } = await apiRequest("/users/me", { method: "PUT", body: payload });
    appliquer(u, u.profileComplete && !user.profileComplete ? "Profil complet : vous pouvez réserver." : "Profil enregistré.");
  }

  async function envoyerPhoto(fichier) {
    const { user: u } = await apiRequest("/users/me/photo", { method: "POST", body: formulaire("photo", fichier) });
    appliquer(u, "Photo de profil enregistrée.");
  }

  async function retirerPhoto() {
    try {
      const { user: u } = await apiRequest("/users/me/photo", { method: "DELETE" });
      appliquer(u, "Photo retirée.");
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function envoyerPiece(fichier) {
    const { user: u } = await apiRequest("/users/me/piece", { method: "POST", body: formulaire("piece", fichier) });
    appliquer(u, "Document envoyé. L'administrateur va le vérifier.");
  }

  async function voirPiece() {
    try {
      setPiece(await imagePrivee(`/users/${user.id}/piece`));
    } catch (err) {
      toast.error(err.message);
    }
  }

  function fermerPiece() {
    URL.revokeObjectURL(piece);
    setPiece("");
  }

  async function changerMotDePasse(payload) {
    await apiRequest("/users/me/password", { method: "PUT", body: payload });
    toast.success("Mot de passe modifié.");
  }

  if (error && !user) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <PageHeader titre="Mon profil" description="Vos informations, votre identité et la sécurité de votre compte." />

      {loading && !user ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_1fr]">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[20rem_1fr]">
          {/* Colonne carte d'identité */}
          <aside className={`${panneau} p-6 lg:sticky lg:top-24`}>
            <div className="flex flex-col items-center text-center">
              <Avatar user={user} size="xl" />
              <p className="mt-4 font-stretch-semi-expanded text-xl font-bold">{user.nom}</p>
              <p className="text-sm text-muted">{user.email}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <RoleBadge role={user.role} />
                {user.verified && <VerifiedBadge />}
              </div>
              <p className="mt-3 text-xs text-muted">Membre depuis le {formatDate(user.createdAt)}</p>
            </div>

            {user.role !== "admin" && (
              <div className="mt-6 border-t border-ink/10 pt-5">
                <p className="text-sm font-semibold">{user.profileComplete ? "Profil complet" : "Pour compléter votre profil"}</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {etapes(user).map((e) => (
                    <li key={e.label} className="flex items-center gap-2">
                      {e.fait ? (
                        <Check className="size-4 text-ok" aria-hidden="true" />
                      ) : (
                        <Circle className="size-4 text-muted" aria-hidden="true" />
                      )}
                      <span className={e.fait ? "" : "text-muted"}>{e.label}</span>
                      <span className="sr-only">{e.fait ? " : fait" : " : à faire"}</span>
                    </li>
                  ))}
                </ul>
                {!user.verified && user.profileComplete && (
                  <p className="mt-4 flex gap-2 text-sm text-muted">
                    <ShieldCheck className="size-4 shrink-0 text-info" aria-hidden="true" />
                    L'administrateur vérifiera votre identité pour afficher le badge « vérifié ».
                  </p>
                )}
              </div>
            )}
          </aside>

          <div className="space-y-6">
            <Section titre="Photo de profil" description="Elle apparaît sur vos réservations et vos avis. JPEG, PNG ou WebP, 3 Mo maximum.">
              <ImageUpload
                maxMo={3}
                onUpload={envoyerPhoto}
                boutonLibelle={user.photo ? "Changer la photo" : "Ajouter une photo"}
                rendu={(apercu) => <Avatar user={user} src={apercu} size="lg" />}
              />
              {user.photo && (
                <button type="button" onClick={retirerPhoto} className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg text-sm font-medium text-danger hover:underline">
                  <Trash2 className="size-4" aria-hidden="true" />
                  Retirer la photo
                </button>
              )}
            </Section>

            <Section titre="Informations personnelles">
              {/* key : le formulaire repart des valeurs enregistrées après chaque mise à jour */}
              <ProfileForm key={user.cin + user.nom + user.registreCommerce} user={user} onSubmit={enregistrerProfil} />
            </Section>

            {user.role !== "admin" && (
              <Section
                titre="Pièce d'identité (facultatif)"
                description="Photo de votre CIN ou de votre permis de conduire. Elle est rangée dans un dossier privé : seuls vous et l'administrateur pouvez la voir."
              >
                <ImageUpload
                  maxMo={5}
                  onUpload={envoyerPiece}
                  boutonLibelle={user.aPieceIdentite ? "Remplacer le document" : "Envoyer un document"}
                  rendu={(apercu) =>
                    apercu ? (
                      <img src={apercu} alt="Aperçu du document" className="h-20 w-32 rounded-lg object-cover ring-1 ring-ink/10" />
                    ) : (
                      <span className="grid h-20 w-32 place-items-center rounded-lg bg-ink/5 text-muted">
                        <FileImage className="size-7" aria-hidden="true" />
                      </span>
                    )
                  }
                />
                {user.aPieceIdentite && (
                  <p className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                    <span className="inline-flex items-center gap-1.5 text-ok">
                      <Check className="size-4" aria-hidden="true" />
                      Document envoyé
                    </span>
                    <Button size="sm" variant="ghost" onClick={voirPiece}>
                      Voir le document
                    </Button>
                  </p>
                )}
              </Section>
            )}

            <Section titre="Mot de passe" description="Pour votre sécurité, saisissez d'abord votre mot de passe actuel.">
              <PasswordForm onSubmit={changerMotDePasse} />
            </Section>
          </div>
        </div>
      )}

      <Modal open={Boolean(piece)} onClose={fermerPiece} title="Ma pièce d'identité" size="lg">
        {piece && <img src={piece} alt="Pièce d'identité envoyée" className="w-full rounded-xl" />}
      </Modal>
    </>
  );
}
