import { Router } from "express";
import { verifyAdmin, verifySeller, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { VerificationController } from "./verification.controller";
import { requestVerificationSchema, reviewVerificationSchema } from "./verification.validation";

const router = Router();

// seller
router.get("/me", verifyToken, verifySeller, VerificationController.getMine);
router.post("/", verifyToken, verifySeller, validateRequest(requestVerificationSchema), VerificationController.request);

// admin
router.get("/admin", verifyToken, verifyAdmin, VerificationController.list);
router.patch(
  "/admin/:userId",
  verifyToken,
  verifyAdmin,
  validateRequest(reviewVerificationSchema),
  VerificationController.review
);

export const VerificationRoutes = router;