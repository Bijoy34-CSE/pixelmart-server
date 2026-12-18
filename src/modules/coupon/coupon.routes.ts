import { Router } from "express";
import { verifySeller, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { CouponController } from "./coupon.controller";
import { createCouponSchema, toggleCouponSchema } from "./coupon.validation";

const router = Router();

router.use(verifyToken, verifySeller);

router.get("/mine", CouponController.listMine);
router.post("/", validateRequest(createCouponSchema), CouponController.create);
router.patch("/:code", validateRequest(toggleCouponSchema), CouponController.setActive);
router.delete("/:code", CouponController.remove);

export const CouponRoutes = router;