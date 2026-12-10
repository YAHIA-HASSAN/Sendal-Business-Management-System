import { dashboardService } from "../container.js";
export const dashboardController = {
  get: async (_req, res) => res.json(await dashboardService.getSummary()),
};
