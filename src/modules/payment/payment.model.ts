import { Schema, model } from "mongoose";

const paymentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    buyer: { type: Schema.Types.ObjectId, ref: "User", required: true },
    transactionId: { type: String, required: true, unique: true },
    gateway: { type: String, default: "stripe" },
    amount: { type: Number, required: true },
    currency: { type: String, default: "usd" },
    status: { type: String, enum: ["succeeded", "failed"], required: true },
    validatedAt: Date,
    // only non-sensitive details for support; no card numbers ever reach our db
    gatewayDetails: {
      sessionId: String,
      paymentStatus: String,
      paymentMethod: String,
      cardBrand: String,
    },
  },
  { timestamps: true }
);

paymentSchema.index({ status: 1, createdAt: -1 });

export const Payment = model("Payment", paymentSchema);