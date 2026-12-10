import { authService } from "../container.js";

export const authController = {
  login: async (req, res) =>
    res.json(await authService.login(req.body?.username, req.body?.password)),
  approveDiscount: async (req, res) =>
    res.json(await authService.approveDiscount(req.body ?? {})),
};
