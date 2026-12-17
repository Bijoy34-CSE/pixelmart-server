import Stripe from "stripe";
import { Payment } from "./payment.model";
import { Order } from "../order/order.model";
import { Product } from "../product/product.model";
import { stripe } from "../../config/stripe";
import AppError from "../../utils/AppError";

// called from both the webhook and the success page; the conditional update makes it run once
const fulfillCheckout = async (sessionId: string) => {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent.latest_charge"],
  });
  const orderId = session.metadata?.orderId;

  if (session.payment_status !== "paid" || !orderId) {
    return { paid: false, orderId };
  }

  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $ne: "paid" } },
    { paymentStatus: "paid", orderStatus: "completed", paidAt: new Date() },
    { returnDocument: "after" }
  );

  // null means another request already fulfilled this order
  if (order) {
    const intent = session.payment_intent as Stripe.PaymentIntent | null;
    const charge = intent?.latest_charge as Stripe.Charge | null;

    await Payment.create({
      order: order._id,
      buyer: order.buyer,
      transactionId: intent?.id ?? session.id,
      amount: (session.amount_total ?? 0) / 100,
      currency: session.currency ?? "usd",
      status: "succeeded",
      validatedAt: new Date(),
      gatewayDetails: {
        sessionId: session.id,
        paymentStatus: session.payment_status,
        paymentMethod: charge?.payment_method_details?.type,
        cardBrand: charge?.payment_method_details?.card?.brand,
      },
    });

    await Product.bulkWrite(
      order.items.map((item) => ({
        updateOne: { filter: { _id: item.product }, update: { $inc: { totalSales: 1 } } },
      }))
    );
  }

  return { paid: true, orderId };
};

const markSessionClosed = async (session: Stripe.Checkout.Session, status: "cancelled" | "failed") => {
  const orderId = session.metadata?.orderId;
  if (!orderId) return;

  await Order.updateOne(
    { _id: orderId, paymentStatus: "unpaid", orderStatus: "pending" },
    { orderStatus: status, ...(status === "failed" && { paymentStatus: "failed" }) }
  );
};

const verifySession = async (sessionId: string, buyerId: string) => {
  const session = await stripe.checkout.sessions.retrieve(sessionId).catch(() => null);
  if (!session?.metadata?.orderId) throw new AppError(404, "Payment session not found");

  const order = await Order.findById(session.metadata.orderId).select("buyer").lean();
  if (!order || order.buyer.toString() !== buyerId) throw new AppError(404, "Order not found");

  await fulfillCheckout(sessionId);

  return Order.findById(session.metadata.orderId)
    .select("orderNumber items total subtotal discount paymentStatus orderStatus paidAt createdAt")
    .lean();
};

export const PaymentService = { fulfillCheckout, markSessionClosed, verifySession };