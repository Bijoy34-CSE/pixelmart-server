import { Router } from "express";

const router = Router();

// each module registers its router here as we build it
const moduleRoutes: { path: string; route: Router }[] = [];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;