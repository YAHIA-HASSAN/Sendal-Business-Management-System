import { inventoryService } from "../container.js";
export const inventoryController = {
  create: async (req, res) =>
    res
      .status(201)
      .json(await inventoryService.create(req.body ?? {}, req.user)),
  update: async (req, res) =>
    res.json(
      await inventoryService.update(req.params.id, req.body ?? {}, req.user),
    ),
};
