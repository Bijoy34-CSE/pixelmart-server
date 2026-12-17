import { Request, Response } from "express";
import Stripe from "stripe";
import { PaymentService } from "./payment.service";
import { stripe } from "../../config/stripe";
import { config } from "../../config";
import { sendResponse } from "../../utils/sendResponse";

const webhook = async (req: Request, res: Response) => {
  const signature = req.headers["stripe-signature"];
  let event: Stripe.Event;

  try {
    // req.body is the raw buffer here; stripe needs it untouched to check the signature
    event = stripe.webhooks.constructEvent(req.body, signature as string, config.stripeWebhookSecret);
  } catch {
    res.status(400).send("Invalid Stripe signature");
    return;
  }

  const session = event.data.object as Stripe.Checkout.Session;

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await PaymentService.fulfillCheckout(session.id);
      break;
    case "checkout.session.expired":
      await PaymentService.markSessionClosed(session, "cancelled");
      break;
    case "checkout.session.async_payment_failed":
      await PaymentService.markSessionClosed(session, "failed");
      break;
  }

  res.json({ received: true });
};

const verify = async (req: Request, res: Response) => {
  const data = await PaymentService.verifySession(req.body.sessionId, req.user!.id);
  sendResponse(res, { statusCode: 200, message: "Payment checked", data });
};

export const PaymentController = { webhook, verify };