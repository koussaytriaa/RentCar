import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import HomePage from "./pages/HomePage";
import CarDetailPage from "./pages/CarDetailPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import AgencyCarsPage from "./pages/AgencyCarsPage";
import AgencyBookingsPage from "./pages/AgencyBookingsPage";
import DashboardPage from "./pages/DashboardPage";

// Table des routes : publiques, puis une ProtectedRoute par rôle.
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Navigate to="/accueil" replace />} />
        <Route path="/accueil" element={<HomePage />} />
        <Route path="/voitures/:id" element={<CarDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/inscription" element={<SignupPage />} />

        <Route
          path="/mes-reservations"
          element={
            <ProtectedRoute role="client">
              <MyBookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/agence"
          element={
            <ProtectedRoute role="agence">
              <AgencyCarsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/agence/reservations"
          element={
            <ProtectedRoute role="agence">
              <AgencyBookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute role="admin">
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/accueil" replace />} />
      </Route>
    </Routes>
  );
}
