import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { StatsController } from "./stats.controller";

const router = Router();

router.get("/buyer", verifyToken, verifyBuyer, StatsController.buyerStats);

export const StatsRoutes = router;