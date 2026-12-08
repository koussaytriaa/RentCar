import { useState } from "react";
import toast from "react-hot-toast";
import { FileText } from "lucide-react";
import Button from "./ui/Button";
import { telecharger } from "../lib/api";

// Télécharge l'historique d'un client en PDF.
//   admin  : path="/admin/users/<id>/historique" (tout son historique)
//   agence : path="/bookings/<id>/historique-client" (ses réservations chez l'agence)
export default function HistoriqueButton({ path, className = "" }) {
  const [enCours, setEnCours] = useState(false);

  async function telechargerHistorique() {
    setEnCours(true);
    try {
      await telecharger(path, "historique-client.pdf");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Button variant="secondary" size="sm" loading={enCours} onClick={telechargerHistorique} className={className}>
      <FileText className="size-4" aria-hidden="true" />
      Historique PDF
    </Button>
  );
}
