import { Router } from "express";
import { verifyAdmin, verifyBuyer, verifySeller, verifyToken } from "../../middlewares/auth";
import { StatsController } from "./stats.controller";

const router = Router();

router.get("/buyer", verifyToken, verifyBuyer, StatsController.buyerStats);
router.get("/seller", verifyToken, verifySeller, StatsController.sellerStats);
router.get("/seller/sales", verifyToken, verifySeller, StatsController.sellerSales);
router.get("/seller/earnings", verifyToken, verifySeller, StatsController.sellerEarnings);
router.get("/admin", verifyToken, verifyAdmin, StatsController.adminStats);

export const StatsRoutes = router;