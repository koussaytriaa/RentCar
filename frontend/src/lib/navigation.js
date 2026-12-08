import {
  Bell,
  CalendarDays,
  CalendarRange,
  Car,
  ClipboardList,
  Heart,
  History,
  LayoutDashboard,
  MessageSquareWarning,
  Search,
  Star,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

// Menu de la barre latérale, par rôle. Groupé par tâche (pas par table de la base).
// `end` : le lien n'est actif que sur ce chemin exact (sinon "/client" serait
// actif aussi sur "/client/reservations").
export const NAVIGATION = {
  client: [
    {
      titre: "Mes locations",
      liens: [
        { to: "/client", label: "Accueil", icon: LayoutDashboard, end: true },
        { to: "/accueil#voitures", label: "Trouver une voiture", icon: Search },
        { to: "/client/reservations", label: "Mes réservations", icon: CalendarDays },
        { to: "/client/favoris", label: "Favoris", icon: Heart },
      ],
    },
    {
      titre: "Suivi",
      liens: [
        { to: "/client/avis", label: "Mes avis", icon: Star },
        { to: "/client/reclamations", label: "Mes réclamations", icon: MessageSquareWarning },
      ],
    },
  ],
  agence: [
    {
      titre: "Activité",
      liens: [
        { to: "/agence", label: "Accueil", icon: LayoutDashboard, end: true },
        { to: "/agence/reservations", label: "Réservations reçues", icon: ClipboardList },
        { to: "/agence/calendrier", label: "Calendrier", icon: CalendarRange },
      ],
    },
    {
      titre: "Ma flotte",
      liens: [
        { to: "/agence/voitures", label: "Mes voitures", icon: Car },
        { to: "/agence/revenus", label: "Revenus", icon: Wallet },
        { to: "/agence/avis", label: "Avis reçus", icon: Star },
      ],
    },
  ],
  admin: [
    {
      titre: "Vue d'ensemble",
      liens: [{ to: "/admin", label: "Accueil", icon: LayoutDashboard, end: true }],
    },
    {
      titre: "Modération",
      liens: [
        { to: "/admin/utilisateurs", label: "Utilisateurs", icon: Users },
        { to: "/admin/voitures", label: "Voitures", icon: Car },
        { to: "/admin/reservations", label: "Réservations", icon: ClipboardList },
        { to: "/admin/reclamations", label: "Réclamations", icon: MessageSquareWarning },
        { to: "/admin/avis", label: "Avis", icon: Star },
        { to: "/admin/journal", label: "Journal d'activité", icon: History },
      ],
    },
  ],
};

// Liens du bas de la barre latérale, communs à tous les rôles (compte, hors menu principal).
export const NAVIGATION_COMPTE = [
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profil", label: "Mon profil", icon: UserRound },
];
