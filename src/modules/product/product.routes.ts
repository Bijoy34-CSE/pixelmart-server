import { Router } from "express";
import { ProductController } from "./product.controller";

const router = Router();

router.get("/", ProductController.getProducts);
router.get("/featured", ProductController.getFeatured);
router.get("/trending", ProductController.getTrending);
router.get("/:slug/related", ProductController.getRelated);
router.get("/:slug", ProductController.getBySlug);

export const ProductRoutes = router;