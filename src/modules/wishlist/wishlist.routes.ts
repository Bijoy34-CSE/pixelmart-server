import { Router } from "express";
import { verifyBuyer, verifyToken } from "../../middlewares/auth";
import { WishlistController } from "./wishlist.controller";

const router = Router();

router.use(verifyToken, verifyBuyer);

router.get("/", WishlistController.getWishlist);
router.get("/ids", WishlistController.getIds);
router.post("/:productId", WishlistController.add);
router.delete("/:productId", WishlistController.remove);

export const WishlistRoutes = router;