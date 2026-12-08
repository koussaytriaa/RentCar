import { useState } from "react";
import toast from "react-hot-toast";
import { FileDown, FileSpreadsheet } from "lucide-react";
import Button from "./ui/Button";
import { avecParams, telecharger } from "../lib/api";

// Export des réservations (agence : les siennes, admin : toutes) avec les filtres affichés.
//   <ExportButtons filtres={{ statut: params.statut, q: params.q }} />
export default function ExportButtons({ filtres }) {
  const [enCours, setEnCours] = useState("");

  async function exporter(format) {
    setEnCours(format);
    try {
      await telecharger(avecParams("/bookings/export", { ...filtres, format }), `reservations.${format}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnCours("");
    }
  }

  return (
    <div className="flex gap-2" role="group" aria-label="Exporter la liste">
      <Button variant="secondary" size="sm" loading={enCours === "csv"} onClick={() => exporter("csv")}>
        <FileSpreadsheet className="size-4" aria-hidden="true" />
        Export CSV
      </Button>
      <Button variant="secondary" size="sm" loading={enCours === "pdf"} onClick={() => exporter("pdf")}>
        <FileDown className="size-4" aria-hidden="true" />
        Export PDF
      </Button>
    </div>
  );
}
