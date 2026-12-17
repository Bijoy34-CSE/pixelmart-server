import { Router } from "express";
import { verifyAdmin, verifyBuyer, verifySeller, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { ReviewController } from "./review.controller";
import { createReviewSchema, removeReviewSchema, updateReviewSchema } from "./review.validation";

const router = Router();

// public
router.get("/latest", ReviewController.latest);
router.get("/product/:productId", ReviewController.productReviews);

// buyer
router.get("/eligibility/:productId", verifyToken, ReviewController.eligibility);
router.get("/mine", verifyToken, verifyBuyer, ReviewController.mine);
router.post("/", verifyToken, verifyBuyer, validateRequest(createReviewSchema), ReviewController.create);
router.patch("/:id", verifyToken, verifyBuyer, validateRequest(updateReviewSchema), ReviewController.update);
router.delete("/:id", verifyToken, verifyBuyer, ReviewController.remove);

// seller and admin
router.get("/seller", verifyToken, verifySeller, ReviewController.sellerReviews);
router.get("/admin", verifyToken, verifyAdmin, ReviewController.allReviews);
router.patch("/:id/remove", verifyToken, verifyAdmin, validateRequest(removeReviewSchema), ReviewController.moderate);

export const ReviewRoutes = router;