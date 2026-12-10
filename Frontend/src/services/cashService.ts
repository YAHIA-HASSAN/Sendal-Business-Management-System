import { json, request } from "../api/http";
import type { ApiDrawer, CashMovement } from "../api/contracts";
import type { CashDrawerRecord } from "../data/invoiceStore";

export async function getCashDrawer(): Promise<CashDrawerRecord> {
  const drawers = await request<ApiDrawer[]>("/cashDrawers");
  const drawer = drawers[0] ?? {
    id: "drawer-main",
    balance: 0,
    last_cash_movement: null,
  };
  return {
    id: drawer.id,
    balance: drawer.balance,
    lastUpdate: drawer.last_cash_movement,
  };
}
export const getCashMovements = () =>
  request<CashMovement[]>("/cashMovements?_sort=date_time&_order=desc");
export const createExpense = (input: {
  amount: number;
  reason: string;
  userId: string;
}) =>
  request<CashMovement>(
    "/cash-movements/withdraw",
    json("POST", {
      amount: input.amount,
      reason: input.reason,
      user_id: input.userId,
    }),
  );
