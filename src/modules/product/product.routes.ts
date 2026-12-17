import { Router } from "express";
import { verifySeller, verifyToken } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { ProductController } from "./product.controller";
import { SellerProductController } from "./seller-product.controller";
import { createProductSchema, updateProductSchema, uploadUrlSchema } from "./product.validation";

const router = Router();

// seller-only management routes
router.post("/seller/upload-url", verifyToken, verifySeller, validateRequest(uploadUrlSchema), SellerProductController.uploadUrl);
router.get("/seller/mine", verifyToken, verifySeller, SellerProductController.listMine);
router.get("/seller/mine/:id", verifyToken, verifySeller, SellerProductController.getMine);
router.post("/seller", verifyToken, verifySeller, validateRequest(createProductSchema), SellerProductController.create);
router.patch("/seller/:id", verifyToken, verifySeller, validateRequest(updateProductSchema), SellerProductController.update);
router.patch("/seller/:id/archive", verifyToken, verifySeller, SellerProductController.archive);
router.delete("/seller/:id", verifyToken, verifySeller, SellerProductController.remove);

// public routes
router.get("/", ProductController.getProducts);
router.get("/featured", ProductController.getFeatured);
router.get("/trending", ProductController.getTrending);
router.get("/:slug/related", ProductController.getRelated);
router.get("/:slug", ProductController.getBySlug);

export const ProductRoutes = router;