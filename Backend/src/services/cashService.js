import { randomUUID } from "node:crypto";

const fail = (status, message) => Object.assign(new Error(message), { status });

export function createCashService(
  repository,
  { uuid = randomUUID, now = () => new Date().toISOString() } = {},
) {
  return {
    async withdraw(input, actor) {
      const amount = Number(input.amount);
      const reason = String(input.reason ?? "").trim();
      if (!Number.isFinite(amount) || amount <= 0 || !reason) {
        throw fail(400, "المبلغ والسبب مطلوبان.");
      }
      return repository.transaction(async (db) => {
        const drawer = await db.lockDrawer();
        if (!drawer || Number(drawer.balance) < amount) {
          throw fail(409, "رصيد الخزنة غير كافٍ.");
        }
        const movementId = uuid();
        const movement = await db.createMovement({
          id: movementId,
          datetime: now(),
          amount,
          reason,
          userId: actor.id,
        });
        await db.decrementDrawer(amount, movementId, drawer.id);
        return movement;
      });
    },
  };
}
