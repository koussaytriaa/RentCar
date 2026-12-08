import { Suspense, startTransition, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, MessageSquareWarning, Moon, PanelLeftClose, PanelLeftOpen, Sun, UserRoundPen, X } from "lucide-react";
import toast from "react-hot-toast";
import Sidebar from "./Sidebar";
import NotificationBell from "./NotificationBell";
import UserMenu from "./UserMenu";
import Skeleton from "../ui/Skeleton";
import useAuth from "../../hooks/useAuth";
import useNotificationCount from "../../hooks/useNotifications";
import { ThemeContext } from "../../ThemeContext";
import { apiRequest, getPreference, savePreference } from "../../lib/api";
import { formatDate } from "../../lib/format";
import Button from "../ui/Button";

// Gabarit des espaces connectés (client, agence, admin) :
//   barre latérale (bureau : fixe, réductible aux icônes ; téléphone : tiroir)
//   + barre du haut (menu, thème, cloche, avatar) + page courante.
export default function DashboardLayout() {
  const { user, logout, updateUser, relireProfil } = useAuth();
  const { sombre, basculer } = useContext(ThemeContext);
  const { nonLues, relire } = useNotificationCount(Boolean(user));
  const [replie, setReplie] = useState(() => getPreference("sidebar") === "replie");
  const tiroirRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Nouvelle page : en haut, et le tiroir mobile se ferme.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    tiroirRef.current?.close();
  }, [pathname]);

  useEffect(() => savePreference("sidebar", replie ? "replie" : "ouvert"), [replie]);

  // Nouvelle notification : le profil a peut-être changé (badge « vérifié », demande de correction).
  const nonLuesAvant = useRef(nonLues);
  useEffect(() => {
    if (nonLues > nonLuesAvant.current) relireProfil();
    nonLuesAvant.current = nonLues;
  }, [nonLues, relireProfil]);

  const [envoiCorrection, setEnvoiCorrection] = useState(false);
  async function correctionFaite() {
    setEnvoiCorrection(true);
    try {
      const demandeur = user.correction?.auteur?.role; // qui a demandé, pour le message de confirmation
      const { user: u } = await apiRequest("/users/me/correction-faite", { method: "POST" });
      updateUser(u);
      toast.success(demandeur === "agence" ? "Merci ! L'agence est prévenue." : "Merci ! L'administrateur est prévenu et va revérifier votre profil.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnvoiCorrection(false);
    }
  }

  const handleLogout = () => {
    navigate("/accueil", { replace: true });
    startTransition(logout);
  };

  if (!user) return null; // ProtectedRoute redirige déjà vers /login

  // Bannière « profil incomplet » : un client ne peut pas réserver sans photo + CIN.
  const banniere = !user.profileComplete && user.role !== "admin" && pathname !== "/profil";

  const themeButton = (
    <button
      type="button"
      onClick={basculer}
      aria-label={sombre ? "Passer en thème clair" : "Passer en thème sombre"}
      className="grid size-11 place-items-center rounded-xl text-ink/75 transition-colors hover:bg-ink/5 hover:text-ink"
    >
      {sombre ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
    </button>
  );

  return (
    <div className="min-h-svh bg-bg">
      <a href="#contenu" className="fixed top-2 left-4 z-[60] -translate-y-20 rounded-lg bg-accent px-4 py-2.5 font-semibold text-on-accent focus:translate-y-0">
        Aller au contenu
      </a>

      {/* Bureau : barre latérale fixe */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-ink/10 bg-surface transition-[width] duration-200 ease-out-strong lg:block ${
          replie ? "w-20" : "w-64"
        }`}
      >
        <Sidebar role={user.role} replie={replie} nonLues={nonLues} onLogout={handleLogout} />
      </aside>

      {/* Téléphone / tablette : tiroir dans un <dialog> (focus piégé, Échap, fond inerte) */}
      <dialog
        ref={tiroirRef}
        aria-label="Menu"
        onClick={(e) => e.target === tiroirRef.current && tiroirRef.current.close()}
        className="m-0 h-full max-h-none w-[min(18rem,85vw)] max-w-none border-r border-ink/10 bg-surface p-0 text-ink backdrop:bg-black/60 lg:hidden"
      >
        <button
          type="button"
          onClick={() => tiroirRef.current.close()}
          aria-label="Fermer le menu"
          className="absolute top-2.5 right-2.5 z-10 grid size-11 place-items-center rounded-xl text-muted hover:bg-ink/5 hover:text-ink"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        <Sidebar role={user.role} nonLues={nonLues} onLogout={handleLogout} />
      </dialog>

      <div className={`transition-[padding] duration-200 ease-out-strong ${replie ? "lg:pl-20" : "lg:pl-64"}`}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-ink/10 bg-bg/80 px-3 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            onClick={() => tiroirRef.current?.showModal()}
            aria-label="Ouvrir le menu"
            className="grid size-11 place-items-center rounded-xl text-ink hover:bg-ink/5 lg:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setReplie((r) => !r)}
            aria-label={replie ? "Déplier le menu" : "Réduire le menu"}
            aria-pressed={replie}
            className="hidden size-11 place-items-center rounded-xl text-ink/70 hover:bg-ink/5 hover:text-ink lg:grid"
          >
            {replie ? <PanelLeftOpen className="size-5" aria-hidden="true" /> : <PanelLeftClose className="size-5" aria-hidden="true" />}
          </button>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {themeButton}
            <NotificationBell nonLues={nonLues} onChange={relire} />
            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-ink/10 sm:block" />
            <UserMenu user={user} onLogout={handleLogout} />
          </div>
        </header>

        <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8">
          {/* Demande de correction (admin ou agence) : reste affichée jusqu'à ce qu'elle soit traitée. */}
          {user.correction && user.role !== "admin" && (
            <div role="status" className="mb-6 flex flex-col gap-3 rounded-2xl border border-danger/35 bg-danger/8 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 gap-3">
                <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold">
                    {user.correction.auteur?.role === "agence"
                      ? `L'agence ${user.correction.auteur.nom} vous demande de corriger votre profil`
                      : "L'administrateur vous demande de corriger votre profil"}
                  </p>
                  <p className="mt-1 text-sm break-words text-ink/85">« {user.correction.message} »</p>
                  <p className="mt-1 text-xs text-muted">
                    Envoyé le {formatDate(user.correction.date)}.{" "}
                    {pathname === "/profil" ? "Faites la modification ci-dessous, puis cliquez sur « J'ai fait la correction »." : ""}
                  </p>
                </div>
              </div>
              {pathname === "/profil" ? (
                <Button size="sm" className="shrink-0" loading={envoiCorrection} onClick={correctionFaite}>
                  J'ai fait la correction
                </Button>
              ) : (
                <Link to="/profil" className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
                  Corriger mon profil
                </Link>
              )}
            </div>
          )}
          {banniere && (
            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3">
                <UserRoundPen className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Complétez votre profil</p>
                  <p className="text-sm text-ink/80">
                    {user.role === "client"
                      ? "Ajoutez une photo et votre numéro de CIN : c'est nécessaire pour réserver une voiture."
                      : "Ajoutez une photo, votre CIN et votre registre de commerce pour rassurer vos clients."}
                  </p>
                </div>
              </div>
              <Link to="/profil" className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent hover:brightness-110">
                Compléter mon profil
              </Link>
            </div>
          )}
          {/* Les pages sont chargées à la demande (React.lazy dans App.jsx) : squelette en attendant. */}
          <Suspense
            fallback={
              <div aria-busy="true" aria-label="Chargement de la page">
                <Skeleton className="h-10 w-64" />
                <Skeleton className="mt-8 h-72 rounded-2xl" />
              </div>
            }
          >
            <Outlet context={{ relireNotifications: relire }} />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
