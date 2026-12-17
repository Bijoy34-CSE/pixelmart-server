import { Router } from "express";
import { UserRoutes } from "../modules/user/user.routes";

const router = Router();

const moduleRoutes: { path: string; route: Router }[] = [
  { path: "/users", route: UserRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;