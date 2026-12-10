import { cashService } from "../container.js";
export const cashController = {
  withdraw: async (req, res) =>
    res.status(201).json(await cashService.withdraw(req.body ?? {}, req.user)),
};
