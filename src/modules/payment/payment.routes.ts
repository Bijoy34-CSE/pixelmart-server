import { Router } from "express";
import { z } from "zod";
import { verifyAdmin, verifyBuyer, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { PaymentController } from "./payment.controller";

const router = Router();

const verifySchema = z.object({ sessionId: z.string().startsWith("cs_", "Invalid session id") });

router.get("/admin", verifyToken, verifyAdmin, PaymentController.list);
router.post("/verify", verifyToken, verifyBuyer, validateRequest(verifySchema), PaymentController.verify);

export const PaymentRoutes = router;