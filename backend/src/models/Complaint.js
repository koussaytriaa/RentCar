import mongoose from "mongoose";

export const COMPLAINT_STATUTS = ["ouverte", "resolue"];

const complaintSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    statut: { type: String, enum: COMPLAINT_STATUTS, default: "ouverte" },
    reponse: { type: String, default: "", trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

complaintSchema.index({ client: 1 });
complaintSchema.index({ statut: 1 });

export default mongoose.models.Complaint || mongoose.model("Complaint", complaintSchema);
