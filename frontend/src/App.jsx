import { lazy } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import DashboardLayout from "./components/layout/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";
// Pages publiques
import HomePage from "./pages/HomePage";
import CarDetailPage from "./pages/CarDetailPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
// Espaces connectés : chaque page est chargée à la demande (React.lazy), ainsi le
// visiteur du catalogue ne télécharge ni les graphiques ni les pages d'administration.
// Tous les rôles
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const BookingDetailPage = lazy(() => import("./pages/BookingDetailPage"));
// Client
const ClientHomePage = lazy(() => import("./pages/ClientHomePage"));
const MyBookingsPage = lazy(() => import("./pages/MyBookingsPage"));
const FavoritesPage = lazy(() => import("./pages/FavoritesPage"));
const MyReviewsPage = lazy(() => import("./pages/MyReviewsPage"));
const MyComplaintsPage = lazy(() => import("./pages/MyComplaintsPage"));
// Agence
const AgencyHomePage = lazy(() => import("./pages/AgencyHomePage"));
const AgencyCarsPage = lazy(() => import("./pages/AgencyCarsPage"));
const AgencyBookingsPage = lazy(() => import("./pages/AgencyBookingsPage"));
const AgencyCalendarPage = lazy(() => import("./pages/AgencyCalendarPage"));
const AgencyRevenuePage = lazy(() => import("./pages/AgencyRevenuePage"));
const AgencyReviewsPage = lazy(() => import("./pages/AgencyReviewsPage"));
// Admin
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const AdminUsersPage = lazy(() => import("./pages/AdminUsersPage"));
const AdminCarsPage = lazy(() => import("./pages/AdminCarsPage"));
const AdminBookingsPage = lazy(() => import("./pages/AdminBookingsPage"));
const AdminComplaintsPage = lazy(() => import("./pages/AdminComplaintsPage"));
const AdminReviewsPage = lazy(() => import("./pages/AdminReviewsPage"));
const AdminActivityPage = lazy(() => import("./pages/AdminActivityPage"));

// Un groupe de routes réservé à un rôle (ou à tout utilisateur connecté si role est absent).
const Espace = ({ role }) => (
  <ProtectedRoute role={role}>
    <Outlet />
  </ProtectedRoute>
);

// Table des routes : pages publiques (en-tête du site), puis les espaces connectés
// (barre latérale), un groupe protégé par rôle.
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Navigate to="/accueil" replace />} />
        <Route path="/accueil" element={<HomePage />} />
        <Route path="/voitures/:id" element={<CarDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/inscription" element={<SignupPage />} />
        <Route path="*" element={<Navigate to="/accueil" replace />} />
      </Route>

      {/* Pas connecté → /login (ProtectedRoute), puis le rôle est vérifié groupe par groupe. */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        {/* Tous les rôles connectés */}
        <Route element={<Espace />}>
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>

        <Route element={<Espace role="client" />}>
          <Route path="/client" element={<ClientHomePage />} />
          <Route path="/client/reservations" element={<MyBookingsPage />} />
          <Route path="/client/reservations/:id" element={<BookingDetailPage />} />
          <Route path="/client/favoris" element={<FavoritesPage />} />
          <Route path="/client/avis" element={<MyReviewsPage />} />
          <Route path="/client/reclamations" element={<MyComplaintsPage />} />
          {/* Ancienne adresse */}
          <Route path="/mes-reservations" element={<Navigate to="/client/reservations" replace />} />
        </Route>

        <Route element={<Espace role="agence" />}>
          <Route path="/agence" element={<AgencyHomePage />} />
          <Route path="/agence/voitures" element={<AgencyCarsPage />} />
          <Route path="/agence/reservations" element={<AgencyBookingsPage />} />
          <Route path="/agence/reservations/:id" element={<BookingDetailPage />} />
          <Route path="/agence/calendrier" element={<AgencyCalendarPage />} />
          <Route path="/agence/revenus" element={<AgencyRevenuePage />} />
          <Route path="/agence/avis" element={<AgencyReviewsPage />} />
        </Route>

        <Route element={<Espace role="admin" />}>
          <Route path="/admin" element={<DashboardPage />} />
          <Route path="/admin/utilisateurs" element={<AdminUsersPage />} />
          <Route path="/admin/voitures" element={<AdminCarsPage />} />
          <Route path="/admin/reservations" element={<AdminBookingsPage />} />
          <Route path="/admin/reservations/:id" element={<BookingDetailPage />} />
          <Route path="/admin/reclamations" element={<AdminComplaintsPage />} />
          <Route path="/admin/avis" element={<AdminReviewsPage />} />
          <Route path="/admin/journal" element={<AdminActivityPage />} />
          {/* Ancienne adresse */}
          <Route path="/dashboard" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
