import { pool, transaction } from "../db/pool.js";

export function createCashRepository({
  db = pool,
  runTransaction = transaction,
} = {}) {
  return {
    transaction(work) {
      return runTransaction((client) =>
        work(createCashRepository({ db: client, runTransaction })),
      );
    },
    lockDrawer: async () =>
      (
        await db.query(
          "SELECT * FROM cash_drawer ORDER BY id LIMIT 1 FOR UPDATE",
        )
      ).rows[0],
    createMovement: async (movement) =>
      (
        await db.query(
          "INSERT INTO cash_movement(id,date_time,amount,type,reason,user_id,bill_id) VALUES($1,$2,$3,'out',$4,$5,NULL) RETURNING *,amount::float8",
          [
            movement.id,
            movement.datetime,
            movement.amount,
            movement.reason,
            movement.userId,
          ],
        )
      ).rows[0],
    decrementDrawer: (amount, movementId, drawerId) =>
      db.query(
        "UPDATE cash_drawer SET balance=balance-$1,last_cash_movement=$2 WHERE id=$3",
        [amount, movementId, drawerId],
      ),
  };
}

export const cashRepository = createCashRepository();
