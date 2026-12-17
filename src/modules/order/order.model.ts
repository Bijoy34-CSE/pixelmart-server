import { Schema, model } from "mongoose";

export const ORDER_STATUSES = ["pending", "completed", "cancelled", "failed"] as const;
export const PAYMENT_STATUSES = ["unpaid", "paid", "failed"] as const;

// a snapshot of the product at purchase time, so later price/name edits don't rewrite history
const orderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    seller: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    thumbnail: String,
    unitPrice: { type: Number, required: true }, // regular price
    price: { type: Number, required: true }, // what the buyer paid
    lastDownloadedAt: Date,
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    buyer: { type: Schema.Types.ObjectId, ref: "User", required: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: "usd" },
    orderStatus: { type: String, enum: ORDER_STATUSES, default: "pending" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "unpaid" },
    stripeSessionId: String,
    paidAt: Date,
  },
  { timestamps: true }
);

orderSchema.index({ buyer: 1, createdAt: -1 });
orderSchema.index({ "items.seller": 1, paymentStatus: 1 });
orderSchema.index({ "items.product": 1, paymentStatus: 1 });
orderSchema.index({ paymentStatus: 1, paidAt: -1 });
orderSchema.index({ stripeSessionId: 1 });

export const Order = model("Order", orderSchema);