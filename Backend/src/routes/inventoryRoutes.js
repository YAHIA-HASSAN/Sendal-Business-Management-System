import { Router } from "express";
import { allowRoles } from "../middleware/auth.js";
import { inventoryController } from "../controllers/inventoryController.js";
export const inventoryRoutes = Router();
inventoryRoutes.post(
  "/products",
  allowRoles("admin"),
  inventoryController.create,
);
inventoryRoutes.patch(
  "/products/:id",
  allowRoles("admin"),
  inventoryController.update,
);
