import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { authRoutes } from "./authRoutes.js";
import { billingRoutes } from "./billingRoutes.js";
import { cashRoutes } from "./cashRoutes.js";
import { dashboardRoutes } from "./dashboardRoutes.js";
import { inventoryRoutes } from "./inventoryRoutes.js";
import { resourceRoutes } from "./resourceRoutes.js";

export const apiRouter = Router();
apiRouter.use("/auth", authRoutes);
apiRouter.use(authenticate);
apiRouter.use("/dashboard", dashboardRoutes);
apiRouter.use("/bills", billingRoutes);
apiRouter.use("/inventory", inventoryRoutes);
apiRouter.use("/", cashRoutes);
apiRouter.use("/", resourceRoutes);
