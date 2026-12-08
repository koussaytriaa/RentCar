import { startTransition, useContext, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import Logo from "./Logo";
import Button from "../ui/Button";
import useAuth from "../../hooks/useAuth";
import useToggle from "../../hooks/useToggle";
import { ThemeContext } from "../../ThemeContext";
import { ROLE_LABELS } from "../../lib/constants";
import { wrap } from "../../styles";

// Liens de l'en-tête public selon le rôle ; « Mon espace » mène au tableau de bord du rôle.
const LINKS = {
  visiteur: [{ to: "/accueil", label: "Voitures" }],
  client: [
    { to: "/accueil", label: "Voitures" },
    { to: "/client", label: "Mon espace" },
  ],
  agence: [
    { to: "/accueil", label: "Catalogue" },
    { to: "/agence", label: "Mon espace" },
  ],
  admin: [
    { to: "/accueil", label: "Voitures en ligne" },
    { to: "/admin", label: "Tableau de bord" },
  ],
};

const linkClass = ({ isActive }) =>
  `relative inline-flex h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors ${
    isActive ? "text-ink" : "text-ink/65 hover:text-ink"
  } after:absolute after:inset-x-3 after:bottom-1.5 after:h-0.5 after:origin-left after:rounded-full after:bg-accent after:transition-transform after:duration-200 ${
    isActive ? "after:scale-x-100" : "after:scale-x-0 hover:after:scale-x-100"
  }`;

export default function Header() {
  const { user, logout } = useAuth();
  const { sombre, basculer } = useContext(ThemeContext);
  const [menuOuvert, basculerMenu] = useToggle(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Ferme le menu mobile à chaque changement de page.
  useEffect(() => basculerMenu(false), [location.pathname, basculerMenu]);

  // Sur l'accueil, l'en-tête reste transparent tant que le hero (un écran de haut) est
  // visible derrière lui, puis devient une barre de verre ; ailleurs, dès qu'on défile.
  // setState ne relance le rendu que si la valeur change (deux fois par passage).
  const accueil = location.pathname === "/accueil";
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > (accueil ? window.innerHeight - 72 : 8));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [accueil]);

  const links = LINKS[user?.role || "visiteur"];
  // Sur la photo du hero et les pages de connexion (toujours sombres), l'en-tête garde
  // les couleurs du thème nuit ; au-dessus du hero il est transparent.
  const surHero = accueil && !scrolled && !menuOuvert;
  const forceSombre = surHero || ["/login", "/inscription"].includes(location.pathname);

  // navigate() passe par une transition (React Router 7) : la déconnexion y est jointe,
  // sinon une page protégée redirigerait vers /login avant d'arriver sur /accueil.
  const handleLogout = () => {
    navigate("/accueil", { replace: true });
    startTransition(logout);
  };

  const themeButton = (
    <button
      type="button"
      onClick={basculer}
      aria-label={sombre ? "Passer en thème clair" : "Passer en thème sombre"}
      className="grid size-11 place-items-center rounded-xl text-ink/70 transition-[color,background-color,transform] duration-150 hover:bg-ink/5 hover:text-ink active:scale-[0.94]"
    >
      {sombre ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
    </button>
  );

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b text-ink transition-[background-color,border-color,box-shadow] duration-300 ease-out-strong ${
        forceSombre ? "dark" : ""
      } ${
        surHero
          ? "border-transparent bg-transparent"
          : "border-ink/10 bg-bg/60 shadow-[0_12px_40px_-24px_rgb(0_0_0/0.7)] backdrop-blur-xl backdrop-saturate-150"
      }`}
    >
      <a
        href="#contenu"
        className="absolute top-2 left-4 z-50 -translate-y-20 rounded-lg bg-accent px-4 py-2.5 font-semibold text-on-accent focus:translate-y-0"
      >
        Aller au contenu
      </a>

      <div className={`${wrap} flex h-16 items-center justify-between gap-4`}>
        <Logo />

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink key={l.to + l.label} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {themeButton}
          {user ? (
            <>
              <div className="hidden text-right leading-tight lg:block">
                <p className="text-sm font-semibold">{user.nom}</p>
                <p className="text-xs text-muted">{ROLE_LABELS[user.role]}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                <LogOut className="size-4" aria-hidden="true" />
                Se déconnecter
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" to="/login" state={{ from: location }}>
                Se connecter
              </Button>
              <Button size="sm" to="/inscription">
                Créer un compte
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 md:hidden">
          {themeButton}
          <button
            type="button"
            onClick={basculerMenu}
            aria-expanded={menuOuvert}
            aria-controls="menu-mobile"
            aria-label={menuOuvert ? "Fermer le menu" : "Ouvrir le menu"}
            className="grid size-11 place-items-center rounded-xl text-ink transition-colors hover:bg-ink/5"
          >
            {menuOuvert ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOuvert && (
        <div id="menu-mobile" className="h-[calc(100svh-4rem)] overflow-y-auto border-t border-ink/10 md:hidden">
          <nav aria-label="Navigation mobile" className={`${wrap} flex flex-col gap-1 py-6`}>
            {links.map((l) => (
              <NavLink
                key={l.to + l.label}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `flex h-14 items-center rounded-xl px-4 font-stretch-semi-expanded text-xl font-bold ${
                    isActive ? "bg-ink/5 text-ink" : "text-ink/75"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
            <div className="mt-6 flex flex-col gap-3 border-t border-ink/10 pt-6">
              {user ? (
                <>
                  <p className="px-1 text-sm text-muted">
                    Connecté : <span className="font-semibold text-ink">{user.nom}</span> ({ROLE_LABELS[user.role]})
                  </p>
                  <Button variant="secondary" onClick={handleLogout} className="w-full">
                    <LogOut className="size-4" aria-hidden="true" />
                    Se déconnecter
                  </Button>
                </>
              ) : (
                <>
                  <Button to="/inscription" className="w-full">
                    Créer un compte
                  </Button>
                  <Button variant="secondary" to="/login" state={{ from: location }} className="w-full">
                    Se connecter
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
