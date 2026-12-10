import { Router } from "express";
import { allowRoles } from "../middleware/auth.js";
import { dashboardController } from "../controllers/dashboardController.js";
export const dashboardRoutes = Router();
dashboardRoutes.get("/", allowRoles("admin"), dashboardController.get);
