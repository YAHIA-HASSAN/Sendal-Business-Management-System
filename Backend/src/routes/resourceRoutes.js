import { Router } from "express";
import { resourceController } from "../controllers/resourceController.js";

export const resourceRoutes = Router();
resourceRoutes.get("/:resource", resourceController.list);
resourceRoutes.get("/:resource/:id", resourceController.get);
resourceRoutes.post("/:resource", resourceController.create);
resourceRoutes.patch("/:resource/:id", resourceController.update);
resourceRoutes.delete("/:resource/:id", resourceController.remove);
