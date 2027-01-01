import { billingService } from "../container.js";

export const billingController = {
  issue: async (req, res) =>
    res
      .status(201)
      .json(await billingService.issueBill(req.body ?? {}, req.user)),
  addPayment: async (req, res) =>
    res
      .status(201)
      .json(
        await billingService.addBillPayment(
          req.params.invoiceNumber,
          req.body ?? {},
          req.user,
        ),
      ),
  get: async (req, res) =>
    res.json(await billingService.getBill(req.params.invoiceNumber)),
  remove: async (req, res) =>
    res.json(await billingService.deleteBill(req.params.invoiceNumber, req.user)),
};
