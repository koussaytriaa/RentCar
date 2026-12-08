import { useState } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, Ban, Eye, IdCard, MessageSquareWarning, RotateCcw, Search, Trash2, Users } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Modal from "../components/ui/Modal";
import Select from "../components/ui/Select";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Input from "../components/ui/Input";
import ActionIcone from "../components/ui/ActionIcone";
import Avatar, { VerifiedBadge } from "../components/ui/Avatar";
import { RoleBadge } from "../components/layout/UserMenu";
import EmptyState from "../components/ui/EmptyState";
import DataTable, { FilterTabs, Pagination, SearchInput } from "../components/ui/DataTable";
import useListe from "../hooks/useListe";
import { apiRequest, imagePrivee } from "../lib/api";
import { formatDate, pluriel } from "../lib/format";
import { panneau } from "../styles";

const ROLES = [
  { value: "", label: "Tous" },
  { value: "client", label: "Clients" },
  { value: "agence", label: "Agences" },
  { value: "admin", label: "Administrateurs" },
];
const ETATS = [
  { value: "a_verifier", label: "À vérifier" },
  { value: "verifie", label: "Vérifiés" },
  { value: "incomplet", label: "Profil incomplet" },
  { value: "correction", label: "Correction demandée" },
  { value: "suspendu", label: "Suspendus" },
];

// Ce que la suspension change, dit avant de confirmer.
const EFFETS_SUSPENSION = {
  client: "Le client ne peut plus se connecter ni réserver. Ses demandes en attente sont annulées ; ses locations confirmées sont conservées.",
  agence:
    "L'agence ne peut plus se connecter et ses voitures disparaissent du catalogue. Les demandes en attente sur ses voitures sont refusées ; les locations confirmées sont conservées.",
};

// État d'un compte, du plus important au moins important.
function Etat({ u }) {
  if (u.suspendu) return <Badge tone="danger">Suspendu</Badge>;
  if (u.role === "admin") return <Badge tone="ok">Actif</Badge>;
  if (u.correction) return <Badge tone="danger">Correction demandée</Badge>;
  if (u.verified) return <Badge tone="info">Vérifié</Badge>;
  if (u.profileComplete) return <Badge tone="accent">À vérifier</Badge>;
  return <Badge tone="muted">Incomplet</Badge>;
}

function Ligne({ label, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-ink/5 py-2.5 text-sm last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium break-all">{children || <span className="font-normal text-muted">non renseigné</span>}</dd>
    </div>
  );
}

export default function AdminUsersPage() {
  const liste = useListe("/admin/users", { filtres: ["role", "etat"] });
  const { data, setData, params } = liste;
  const [detail, setDetail] = useState(null);
  const [piece, setPiece] = useState(""); // URL blob: de la pièce d'identité affichée
  const [confirmation, setConfirmation] = useState(""); // "suspendre" | "supprimer"
  const [enCours, setEnCours] = useState(false);
  const [correction, setCorrection] = useState(false); // fenêtre « Demander une correction »
  const [messageCorrection, setMessageCorrection] = useState("");
  const [erreurCorrection, setErreurCorrection] = useState("");

  // Remplace un compte dans la liste et dans la fiche ouverte.
  function maj(user) {
    setData((d) => ({ ...d, users: d.users.map((u) => (u._id === user._id ? { ...u, ...user } : u)) }));
    setDetail((d) => (d && d._id === user._id ? { ...d, ...user } : d));
  }

  function fermerDetail() {
    if (piece) URL.revokeObjectURL(piece);
    setPiece("");
    setDetail(null);
  }

  async function voirPiece() {
    try {
      setPiece(await imagePrivee(`/users/${detail._id}/piece`));
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function verifier(verified) {
    setEnCours(true);
    try {
      const { user } = await apiRequest(`/users/${detail._id}/verify`, { method: "PUT", body: { verified } });
      maj({ verified: user.verified, correction: user.correction, _id: user._id });
      toast.success(verified ? `Profil de ${user.nom} vérifié. Il est prévenu.` : `Vérification retirée pour ${user.nom}.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnCours(false);
    }
  }

  // Demande de correction : notification envoyée à l'utilisateur avec le message de l'admin.
  async function envoyerCorrection(e) {
    e.preventDefault();
    const texte = messageCorrection.trim();
    if (texte.length < 5) return setErreurCorrection("Expliquez ce qu'il faut corriger (5 caractères minimum).");
    setEnCours(true);
    try {
      await apiRequest(`/users/${detail._id}/correction`, { method: "POST", body: { message: texte } });
      maj({ _id: detail._id, correction: { message: texte, date: new Date().toISOString() } });
      toast.success(`${detail.nom} a reçu votre demande. Elle reste affichée dans son espace jusqu'à ce qu'il la traite.`);
      setCorrection(false);
    } catch (err) {
      setErreurCorrection(err.message);
    } finally {
      setEnCours(false);
    }
  }

  async function changerSuspension(suspendu) {
    const { user, demandes } = await apiRequest(`/admin/users/${detail._id}/suspension`, { method: "PATCH", body: { suspendu } });
    maj({ _id: user._id, suspendu: user.suspendu });
    let msg = suspendu ? `Compte de ${user.nom} suspendu.` : `Compte de ${user.nom} réactivé.`;
    if (demandes) msg += ` ${pluriel(demandes, "demande en attente traitée", "demandes en attente traitées")}.`;
    toast.success(msg);
  }

  async function supprimer() {
    await apiRequest(`/admin/users/${detail._id}`, { method: "DELETE" });
    toast.success(`Compte de ${detail.nom} supprimé.`);
    fermerDetail();
    liste.reload();
  }

  const colonnes = [
    {
      cle: "nom",
      titre: "Utilisateur",
      tri: "nom",
      rendu: (u) => (
        <button type="button" onClick={() => setDetail(u)} className="flex min-w-0 items-center gap-3 rounded-lg text-left hover:opacity-80">
          <Avatar user={u} size="sm" />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 truncate font-semibold">
              {u.nom}
              {u.verified && <VerifiedBadge compact />}
            </span>
            <span className="block truncate text-xs text-muted">{u.email}</span>
          </span>
        </button>
      ),
    },
    { cle: "role", titre: "Rôle", tri: "role", rendu: (u) => <RoleBadge role={u.role} /> },
    { cle: "cin", titre: "CIN", className: "hidden md:table-cell", rendu: (u) => <span className="tabular-nums">{u.cin || <span className="text-muted">—</span>}</span> },
    { cle: "etat", titre: "État", rendu: (u) => <Etat u={u} /> },
    { cle: "inscrit", titre: "Inscrit le", tri: "createdAt", className: "hidden lg:table-cell", rendu: (u) => <span className="whitespace-nowrap text-muted">{formatDate(u.createdAt)}</span> },
    {
      cle: "actions",
      titre: <span className="sr-only">Actions</span>,
      align: "right",
      rendu: (u) => <ActionIcone label={`Voir la fiche de ${u.nom}`} icon={Eye} onClick={() => setDetail(u)} />,
    },
  ];

  const filtre = params.role || params.etat || params.q;
  const d = detail;

  return (
    <>
      <PageHeader titre="Utilisateurs" description="Vérifiez les identités, suspendez ou supprimez un compte." />

      <section className={panneau}>
        <div className="flex flex-col gap-3 border-b border-ink/10 p-3 xl:flex-row xl:items-center xl:justify-between">
          <FilterTabs options={ROLES} value={params.role} onChange={(v) => liste.setParam("role", v)} label="Filtrer par rôle" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Select aria-label="Filtrer par état" value={params.etat} onChange={(e) => liste.setParam("etat", e.target.value)} placeholder="Tous les états" options={ETATS} className="sm:w-56 [&_select]:h-11" />
            <SearchInput value={params.q} onChange={(v) => liste.setParam("q", v)} placeholder="Nom, e-mail, téléphone, CIN…" className="sm:w-72" />
          </div>
        </div>
        <DataTable
          caption="Utilisateurs"
          colonnes={colonnes}
          lignes={data?.users}
          loading={liste.loading}
          error={liste.error}
          onRetry={liste.reload}
          sort={params.sort}
          onSort={liste.setSort}
          vide={
            filtre ? (
              <EmptyState icon={Search} titre="Aucun compte ne correspond" action={<Button variant="secondary" size="sm" onClick={liste.reinitialiser}>Effacer les filtres</Button>} />
            ) : (
              <EmptyState icon={Users} titre="Aucun utilisateur" />
            )
          }
        />
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={liste.setPage} unite="compte" />}
      </section>

      {/* Fiche d'un compte */}
      <Modal open={Boolean(d)} onClose={fermerDetail} title={d?.nom || ""} size="lg">
        {d && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar user={d} size="lg" />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <RoleBadge role={d.role} />
                  <Etat u={d} />
                </div>
                <p className="text-sm text-muted">Inscrit le {formatDate(d.createdAt)}</p>
              </div>
            </div>

            <dl>
              <Ligne label="E-mail">{d.email}</Ligne>
              <Ligne label="Téléphone">{d.telephone}</Ligne>
              <Ligne label="Adresse">{d.adresse}</Ligne>
              <Ligne label="CIN">{d.cin && <span className="tabular-nums">{d.cin}</span>}</Ligne>
              {d.role === "agence" && <Ligne label="Registre de commerce">{d.registreCommerce}</Ligne>}
              <Ligne label="Photo de profil">{d.photo ? "fournie" : ""}</Ligne>
            </dl>

            {d.correction && (
              <div className="rounded-xl border border-danger/30 bg-danger/8 p-4 text-sm">
                <p className="font-semibold">Correction demandée le {formatDate(d.correction.date)}</p>
                <p className="mt-1 break-words text-ink/85">« {d.correction.message} »</p>
                <p className="mt-1 text-muted">En attente de l'utilisateur. Vous serez notifié quand il l'aura faite.</p>
              </div>
            )}

            {d.role !== "admin" && (
              <div className="rounded-xl border border-ink/10 p-4">
                <p className="flex items-center gap-2 font-semibold">
                  <IdCard className="size-4 text-muted" aria-hidden="true" />
                  Pièce d'identité
                </p>
                {!d.aPieceIdentite ? (
                  <p className="mt-1 text-sm text-muted">Aucune pièce envoyée (facultatif).</p>
                ) : piece ? (
                  <img src={piece} alt={`Pièce d'identité de ${d.nom}`} className="mt-3 max-h-80 w-full rounded-lg bg-ink/5 object-contain" />
                ) : (
                  <Button variant="secondary" size="sm" className="mt-3" onClick={voirPiece}>
                    <Eye className="size-4" aria-hidden="true" />
                    Afficher la pièce
                  </Button>
                )}
              </div>
            )}

            {d.role !== "admin" && (
              <div className="flex flex-col gap-2 border-t border-ink/10 pt-5 sm:flex-row sm:flex-wrap sm:justify-end">
                <Button variant="ghost" className="text-danger hover:bg-danger/10 hover:text-danger sm:mr-auto" onClick={() => setConfirmation("supprimer")}>
                  <Trash2 className="size-4" aria-hidden="true" />
                  Supprimer
                </Button>
                {d.suspendu ? (
                  <Button variant="secondary" onClick={() => changerSuspension(false).catch((e) => toast.error(e.message))}>
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Réactiver
                  </Button>
                ) : (
                  <Button variant="danger" onClick={() => setConfirmation("suspendre")}>
                    <Ban className="size-4" aria-hidden="true" />
                    Suspendre
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => {
                    setMessageCorrection("");
                    setErreurCorrection("");
                    setCorrection(true);
                  }}
                >
                  <MessageSquareWarning className="size-4" aria-hidden="true" />
                  Demander une correction
                </Button>
                {d.verified ? (
                  <Button variant="secondary" loading={enCours} onClick={() => verifier(false)}>
                    Retirer la vérification
                  </Button>
                ) : (
                  <Button loading={enCours} disabled={!d.profileComplete} onClick={() => verifier(true)}>
                    <BadgeCheck className="size-4" aria-hidden="true" />
                    Marquer vérifié
                  </Button>
                )}
              </div>
            )}
            {d.role !== "admin" && !d.verified && !d.profileComplete && (
              <p className="text-right text-sm text-muted">Vérification possible quand le profil est complet (photo et CIN).</p>
            )}
          </div>
        )}
      </Modal>

      <Modal open={correction} onClose={() => setCorrection(false)} title={`Demander une correction à ${d?.nom || ""}`}>
        <form onSubmit={envoyerCorrection} noValidate className="space-y-4">
          <Input
            as="textarea"
            label="Message pour l'utilisateur"
            rows={4}
            maxLength={500}
            value={messageCorrection}
            onChange={(e) => {
              setMessageCorrection(e.target.value);
              setErreurCorrection("");
            }}
            error={erreurCorrection}
            hint="Ex. « La photo de votre pièce d'identité est illisible, merci de la renvoyer. » Il la reçoit en notification."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCorrection(false)}>
              Annuler
            </Button>
            <Button type="submit" loading={enCours}>
              Envoyer
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmation === "suspendre"}
        onClose={() => setConfirmation("")}
        onConfirm={() => changerSuspension(true)}
        titre={`Suspendre ${d?.nom || "ce compte"} ?`}
        libelle="Suspendre le compte"
        danger
      >
        {d && EFFETS_SUSPENSION[d.role]} Vous pourrez le réactiver à tout moment.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmation === "supprimer"}
        onClose={() => setConfirmation("")}
        onConfirm={supprimer}
        titre={`Supprimer ${d?.nom || "ce compte"} ?`}
        libelle="Supprimer définitivement"
        danger
      >
        Le compte, ses favoris et ses notifications sont effacés{d?.role === "agence" ? ", ainsi que ses voitures" : ""}. L'historique des réservations
        passées reste lisible. Impossible si une location confirmée est en cours ou à venir. Cette action est définitive.
      </ConfirmDialog>
    </>
  );
}
