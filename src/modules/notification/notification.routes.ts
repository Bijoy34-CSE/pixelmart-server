import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { NotificationController } from "./notification.controller";

const router = Router();

router.use(verifyToken, verifyBuyer);

router.get("/", NotificationController.getMine);
router.patch("/read", NotificationController.markAllRead);

export const NotificationRoutes = router;