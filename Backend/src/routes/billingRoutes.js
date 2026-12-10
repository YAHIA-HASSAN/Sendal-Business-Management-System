import { Router } from "express";
import { allowRoles } from "../middleware/auth.js";
import { billingController } from "../controllers/billingController.js";
export const billingRoutes = Router();
billingRoutes.post("/issue", billingController.issue);
billingRoutes.post("/:id/payments", billingController.addPayment);
billingRoutes.get("/:id", billingController.get);
billingRoutes.delete("/:id", allowRoles("admin"), billingController.remove);
