import express from "express";
import cors from "cors";
import { config } from "./config";
import router from "./routes";
import { notFound } from "./middlewares/notFound";
import { globalErrorHandler } from "./middlewares/globalErrorHandler";
import { connectDB } from "./config/db";
const app = express();

app.use(cors({ origin: config.clientUrls, credentials: true }));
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