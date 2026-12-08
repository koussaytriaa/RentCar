import { Link } from "react-router-dom";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import usePopover from "../../hooks/usePopover";
import Avatar, { VerifiedBadge } from "../ui/Avatar";
import Badge from "../ui/Badge";
import { ROLE_LABELS } from "../../lib/constants";

const TONS_ROLE = { client: "info", agence: "accent", admin: "neutre" };

// Badge du rôle, couleur différente par rôle (client bleu, agence ambre, admin neutre).
export function RoleBadge({ role }) {
  return <Badge tone={TONS_ROLE[role]}>{ROLE_LABELS[role]}</Badge>;
}

// Avatar + nom + rôle dans la barre du haut ; menu : profil, déconnexion.
export default function UserMenu({ user, onLogout }) {
  const { ouvert, setOuvert, fermer, ref, boutonRef } = usePopover();

  return (
    <div ref={ref} className="relative">
      <button
        ref={boutonRef}
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-haspopup="true"
        className="flex h-11 items-center gap-2.5 rounded-xl pr-2 pl-1 transition-colors hover:bg-ink/5"
      >
        <Avatar user={user} size="sm" />
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-40 truncate text-sm font-semibold">{user.nom}</span>
          <span className="block text-xs text-muted lg:hidden">{ROLE_LABELS[user.role]}</span>
        </span>
        <span className="hidden lg:inline-flex">
          <RoleBadge role={user.role} />
        </span>
        <ChevronDown className="size-4 text-muted" aria-hidden="true" />
        <span className="sr-only">Menu du compte</span>
      </button>

      {ouvert && (
        <div className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-ink/10 bg-surface shadow-2xl shadow-black/30">
          <div className="flex items-center gap-3 border-b border-ink/10 p-4">
            <Avatar user={user} size="md" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.nom}</p>
              <p className="truncate text-sm text-muted">{user.email}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <RoleBadge role={user.role} />
                {user.verified && <VerifiedBadge />}
              </div>
            </div>
          </div>
          <div className="p-1.5">
            <Link to="/profil" onClick={fermer} className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium hover:bg-ink/5">
              <UserRound className="size-4 text-muted" aria-hidden="true" />
              Mon profil
            </Link>
            <button
              type="button"
              onClick={() => {
                fermer();
                onLogout();
              }}
              className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-danger hover:bg-danger/10"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Se déconnecter
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
