import express from "express";
import cors from "cors";
import { config } from "./config";
import { connectDB } from "./config/db";
import router from "./routes";
import { notFound } from "./middlewares/notFound";
import { globalErrorHandler } from "./middlewares/globalErrorHandler";
import { PaymentController } from "./modules/payment/payment.controller";

const app = express();
app.set("trust proxy", 1); // vercel sits in front, so read the real client ip for rate limiting
app.use(cors({ origin: config.clientUrls, credentials: true }));

// stripe signs the raw body, so this route must run before express.json() parses it
app.post(
  "/api/v1/payments/webhook",
  express.raw({ type: "application/json" }),
  async (_req, _res, next) => {
    await connectDB();
    next();
  },
  PaymentController.webhook
);

app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({ success: true, message: "PixelMart API is running" });
});

// make sure the db is ready before any api route runs (needed on serverless)
app.use("/api/v1", async (_req, _res, next) => {
  await connectDB();
  next();
});

app.use("/api/v1", router);

app.use(notFound);
app.use(globalErrorHandler);

export default app;