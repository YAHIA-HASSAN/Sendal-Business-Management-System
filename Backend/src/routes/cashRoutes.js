import { Router } from "express";
import { allowRoles } from "../middleware/auth.js";
import { cashController } from "../controllers/cashController.js";
export const cashRoutes = Router();
cashRoutes.post(
  "/cash-movements/withdraw",
  allowRoles("admin"),
  cashController.withdraw,
);
