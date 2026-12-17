import { Router } from "express";
import { UserRoutes } from "../modules/user/user.routes";
import { CategoryRoutes } from "../modules/category/category.routes";

const router = Router();

const moduleRoutes: { path: string; route: Router }[] = [
  { path: "/users", route: UserRoutes },
  { path: "/categories", route: CategoryRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;