import { Router } from "express";
import { verifyAdmin, verifyBuyer, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { SellerController } from "./seller.controller";
import { applySchema, reviewSchema } from "./seller.validation";

const router = Router();

router.post("/apply", verifyToken, verifyBuyer, validateRequest(applySchema), SellerController.apply);
router.get("/application/me", verifyToken, SellerController.myApplication);
router.get("/applications", verifyToken, verifyAdmin, SellerController.listApplications);
router.patch(
  "/applications/:userId",
  verifyToken,
  verifyAdmin,
  validateRequest(reviewSchema),
  SellerController.review
);
router.get("/:id/public", SellerController.publicProfile);

export const SellerRoutes = router;