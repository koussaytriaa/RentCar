import { NavLink } from "react-router-dom";
import { LogOut } from "lucide-react";
import Logo from "./Logo";
import { NAVIGATION, NAVIGATION_COMPTE } from "../../lib/navigation";

// Un lien du menu. Le lien actif porte la bande oblique ambre (rappel du logo).
// `replie` : barre réduite aux icônes (bureau), le libellé reste lu par les lecteurs d'écran.
function Lien({ lien, replie, badge }) {
  const Icone = lien.icon;
  // Un lien avec ancre (« /accueil#voitures ») n'est jamais marqué actif dans l'espace.
  const avecAncre = lien.to.includes("#");

  return (
    <NavLink
      to={lien.to}
      end={lien.end}
      title={replie ? lien.label : undefined}
      className={({ isActive }) =>
        `group relative flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors ${
          replie ? "justify-center" : ""
        } ${isActive && !avecAncre ? "bg-ink/[0.07] text-ink" : "text-ink/70 hover:bg-ink/5 hover:text-ink"}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && !avecAncre && (
            <span aria-hidden="true" className="bande-active absolute top-2 bottom-2 -left-1 w-2.5 bg-accent" />
          )}
          <Icone className="size-5 shrink-0" aria-hidden="true" />
          <span className={replie ? "sr-only" : "truncate"}>{lien.label}</span>
          {badge > 0 && !replie && (
            <span className="ml-auto rounded-md bg-accent/15 px-1.5 text-xs font-semibold text-accent-ink tabular-nums">
              {badge}
              <span className="sr-only"> non lues</span>
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

// Contenu de la barre latérale (le même sur bureau et dans le tiroir mobile).
export default function Sidebar({ role, replie = false, nonLues = 0, onLogout }) {
  const groupes = NAVIGATION[role] || [];

  return (
    <div className="flex h-full flex-col">
      <div className={`flex h-16 shrink-0 items-center ${replie ? "justify-center" : "px-5"}`}>
        {replie ? (
          <svg viewBox="0 0 36 20" className="h-4 w-7 text-accent" aria-label="RentCar">
            <path d="M0 20 L12 0 H22 L10 20 Z" fill="currentColor" />
            <path d="M16 20 L28 0 H36 L24 20 Z" fill="currentColor" opacity=".5" />
          </svg>
        ) : (
          <Logo />
        )}
      </div>

      <nav aria-label="Menu de l'espace" className="flex-1 overflow-y-auto px-3 pb-4">
        {groupes.map((g) => (
          <div key={g.titre} className="mt-4 first:mt-2">
            <p className={replie ? "sr-only" : "mb-1 px-3 text-xs font-semibold text-muted"}>{g.titre}</p>
            <div className="flex flex-col gap-0.5">
              {g.liens.map((l) => (
                <Lien key={l.to} lien={l} replie={replie} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-ink/10 px-3 py-3">
        <div className="flex flex-col gap-0.5">
          {NAVIGATION_COMPTE.map((l) => (
            <Lien key={l.to} lien={l} replie={replie} badge={l.to === "/notifications" ? nonLues : 0} />
          ))}
          <button
            type="button"
            onClick={onLogout}
            title={replie ? "Se déconnecter" : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-ink/70 transition-colors hover:bg-danger/10 hover:text-danger ${
              replie ? "justify-center" : ""
            }`}
          >
            <LogOut className="size-5 shrink-0" aria-hidden="true" />
            <span className={replie ? "sr-only" : ""}>Se déconnecter</span>
          </button>
        </div>
      </div>
    </div>
  );
}
