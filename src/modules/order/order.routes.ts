import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { OrderController } from "./order.controller";
import { checkoutSchema } from "./order.validation";

const router = Router();

router.get("/my", verifyToken, verifyBuyer, OrderController.getMyOrders);
router.get("/my/:id", verifyToken, verifyBuyer, OrderController.getMyOrder);
router.post("/preview", verifyToken, verifyBuyer, validateRequest(checkoutSchema), OrderController.preview);
router.post("/checkout", verifyToken, verifyBuyer, validateRequest(checkoutSchema), OrderController.checkout);
router.patch("/:id/cancel", verifyToken, verifyBuyer, OrderController.cancel);

export const OrderRoutes = router;