import { Router } from "express";
import { validateRequest } from "../../middlewares/validateRequest";
import { rateLimit } from "../../middlewares/rateLimit";
import { AiController } from "./ai.controller";
import { recommendSchema } from "./ai.validation";

const router = Router();

// public so guests can try it too; the limiter protects the free gemini quota
router.post(
  "/recommend",
  rateLimit({ windowMs: 60_000, max: 8, message: "Too many requests. Please wait a minute and try again." }),
  validateRequest(recommendSchema),
  AiController.recommend
);

export const AiRoutes = router;