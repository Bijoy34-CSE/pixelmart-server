import { Router } from "express";
import { UserRoutes } from "../modules/user/user.routes";
import { CategoryRoutes } from "../modules/category/category.routes";
import { ProductRoutes } from "../modules/product/product.routes";
import { OrderRoutes } from "../modules/order/order.routes";
import { PaymentRoutes } from "../modules/payment/payment.routes";
import { StatsRoutes } from "../modules/stats/stats.routes";
import { SellerRoutes } from "../modules/seller/seller.routes";
import { ReviewRoutes } from "../modules/review/review.routes";
import { AiRoutes } from "../modules/ai/ai.routes";
import { WishlistRoutes } from "../modules/wishlist/wishlist.routes";
import { CouponRoutes } from "../modules/coupon/coupon.routes";
import { VerificationRoutes } from "../modules/verification/verification.routes";
import { NotificationRoutes } from "../modules/notification/notification.routes";

const router = Router();

const moduleRoutes: { path: string; route: Router }[] = [
  { path: "/users", route: UserRoutes },
  { path: "/categories", route: CategoryRoutes },
  { path: "/products", route: ProductRoutes },
  { path: "/orders", route: OrderRoutes },
  { path: "/payments", route: PaymentRoutes },
  { path: "/stats", route: StatsRoutes },
  { path: "/sellers", route: SellerRoutes },
  { path: "/reviews", route: ReviewRoutes },
  { path: "/ai", route: AiRoutes },
  { path: "/wishlist", route: WishlistRoutes },
  { path: "/coupons", route: CouponRoutes },
  { path: "/verification", route: VerificationRoutes },
  { path: "/notifications", route: NotificationRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;