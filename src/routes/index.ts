import { Router } from "express";
import { UserRoutes } from "../modules/user/user.routes";
import { CategoryRoutes } from "../modules/category/category.routes";
import { ProductRoutes } from "../modules/product/product.routes";
import { OrderRoutes } from "../modules/order/order.routes";
import { PaymentRoutes } from "../modules/payment/payment.routes";
const router = Router();

const moduleRoutes: { path: string; route: Router }[] = [
  { path: "/users", route: UserRoutes },
  { path: "/categories", route: CategoryRoutes },
  { path: "/products", route: ProductRoutes },
  { path: "/orders", route: OrderRoutes },
  { path: "/payments", route: PaymentRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;