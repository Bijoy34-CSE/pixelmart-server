import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { UserController } from "./user.controller";
import { changeRoleSchema, changeStatusSchema } from "./user.validation";

const router = Router();

router.get("/me", verifyToken, UserController.getMe);
router.get("/sellers/featured", UserController.getFeaturedSellers);

router.get("/admin", verifyToken, verifyAdmin, UserController.listUsers);
router.get("/admin/:id", verifyToken, verifyAdmin, UserController.getUserDetails);
router.patch("/admin/:id/role", verifyToken, verifyAdmin, validateRequest(changeRoleSchema), UserController.changeRole);
router.patch("/admin/:id/status", verifyToken, verifyAdmin, validateRequest(changeStatusSchema), UserController.changeStatus);

export const UserRoutes = router;