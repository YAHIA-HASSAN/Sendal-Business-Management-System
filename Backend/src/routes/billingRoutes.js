import { Router } from "express";
import { allowRoles } from "../middleware/auth.js";
import { billingController } from "../controllers/billingController.js";
export const billingRoutes = Router();
billingRoutes.post("/issue", billingController.issue);
billingRoutes.post("/:invoiceNumber/payments", billingController.addPayment);
billingRoutes.get("/:invoiceNumber", billingController.get);
billingRoutes.delete("/:invoiceNumber", allowRoles("admin"), billingController.remove);
