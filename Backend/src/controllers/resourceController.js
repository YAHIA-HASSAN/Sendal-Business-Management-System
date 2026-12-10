import { resourceService } from "../container.js";

export const resourceController = {
  list: async (req, res) => {
    const rows = await resourceService.list(
      req.params.resource,
      req.query,
      req.user,
    );
    if (!rows) return res.status(404).json({ message: "المورد غير موجود." });
    res.json(rows);
  },
  get: async (req, res) =>
    res.json(await resourceService.get(req.params.resource, req.params.id)),
  create: async (req, res) =>
    res
      .status(201)
      .json(
        await resourceService.create(
          req.params.resource,
          req.body ?? {},
          req.user,
        ),
      ),
  update: async (req, res) =>
    res.json(
      await resourceService.update(
        req.params.resource,
        req.params.id,
        req.body ?? {},
        req.user,
      ),
    ),
  remove: async (req, res) =>
    res.json(
      await resourceService.remove(
        req.params.resource,
        req.params.id,
        req.user,
      ),
    ),
};
