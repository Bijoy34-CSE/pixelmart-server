import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { CategoryController } from "./category.controller";
import { createCategorySchema, updateCategorySchema } from "./category.validation";

const router = Router();

router.get("/", CategoryController.getActive);
router.get("/all", verifyToken, verifyAdmin, CategoryController.getAll);
router.post(
  "/",
  verifyToken,
  verifyAdmin,
  validateRequest(createCategorySchema),
  CategoryController.create
);
router.patch(
  "/:id",
  verifyToken,
  verifyAdmin,
  validateRequest(updateCategorySchema),
  CategoryController.update
);
router.delete("/:id", verifyToken, verifyAdmin, CategoryController.remove);

export const CategoryRoutes = router;