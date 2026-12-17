import { Router } from "express";
import { verifyToken } from "../../middlewares/auth";
import { UserController } from "./user.controller";

const router = Router();

router.get("/me", verifyToken, UserController.getMe);
router.get("/sellers/featured", UserController.getFeaturedSellers);

export const UserRoutes = router;