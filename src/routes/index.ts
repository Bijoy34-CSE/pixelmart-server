import { Router } from "express";
import { UserRoutes } from "../modules/user/user.routes";
import { CategoryRoutes } from "../modules/category/category.routes";
import { ProductRoutes } from "../modules/product/product.routes";
const router = Router();

const moduleRoutes: { path: string; route: Router }[] = [
  { path: "/users", route: UserRoutes },
  { path: "/categories", route: CategoryRoutes },
  { path: "/products", route: ProductRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;