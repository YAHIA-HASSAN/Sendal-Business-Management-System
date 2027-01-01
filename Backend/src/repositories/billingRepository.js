import { randomUUID } from "node:crypto";
import { pool, transaction } from "../db/pool.js";

export function createBillingRepository({
  db = pool,
  runTransaction = transaction,
  uuid = randomUUID,
} = {}) {
  return {
    transaction(work) {
      return runTransaction((client) =>
        work(createBillingRepository({ db: client, runTransaction, uuid })),
      );
    },
    customerExists: async (customerId) =>
      (await db.query("SELECT 1 FROM customer WHERE id=$1", [customerId]))
        .rowCount > 0,
    lockSaleProduct: async (productId) =>
      (
        await db.query(
          `SELECT p.*, (SELECT selling_price_per_each FROM selling_price_history s WHERE s.product_id=p.id ORDER BY datetime_of_price_update DESC LIMIT 1)::float8 AS price FROM product p WHERE p.id=$1 AND p.active=true FOR UPDATE`,
          [productId],
        )
      ).rows[0],
    nextInvoiceNumber: async () => {
      const current = await db.query("SELECT value FROM app_metadata WHERE key='next_invoice_number'");
      const maximum = await db.query("SELECT COALESCE(MAX(invoice_number),0) AS maximum FROM bill");
      const invoiceNumber = Math.max(Number(current.rows[0]?.value) || 1, Number(maximum.rows[0].maximum) + 1);
      await db.query(
        "INSERT INTO app_metadata(key,value) VALUES('next_invoice_number',$1) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        [String(invoiceNumber + 1)],
      );
      return invoiceNumber;
    },
    createBill: async (row) =>
      (
        await db.query(
          "INSERT INTO bill(id,issue_datetime,status,seller_id,buyer_id,notes,amount,discount_amount,invoice_number) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *,amount::float8,discount_amount::float8",
          [
            row.id,
            row.datetime,
            row.status,
            row.sellerId,
            row.customerId,
            row.notes,
            row.amount,
            row.discount,
            row.invoiceNumber,
          ],
        )
      ).rows[0],
    createSoldItem: (row) =>
      db.query(
        "INSERT INTO sold_item(id,product_id,bill_id,quantity,price_per_each) VALUES($1,$2,$3,$4,$5)",
        [uuid(), row.productId, row.billId, row.quantity, row.price],
      ),
    decreaseStock: (productId, quantity) =>
      db.query("UPDATE product SET stock=stock-$1 WHERE id=$2", [
        quantity,
        productId,
      ]),
    createStockMovement: (row) =>
      db.query(
        "INSERT INTO stock_movement(id,type,quantity,product_id,user_id,bill_id) VALUES($1,$2,$3,$4,$5,$6)",
        [
          uuid(),
          row.type,
          row.quantity,
          row.productId,
          row.userId,
          row.billId ?? null,
        ],
      ),
    addPayment: async (row) =>
      (
        await db.query(
          "INSERT INTO payment_history(id,amount,payment_method,datetime,bill_id) VALUES($1,$2,$3,$4,$5) RETURNING *,amount::float8",
          [uuid(), row.amount, row.method, row.datetime, row.billId],
        )
      ).rows[0],
    createCashMovement: (row) =>
      db.query(
        "INSERT INTO cash_movement(id,date_time,amount,type,reason,user_id,bill_id) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [
          row.id,
          row.datetime,
          row.amount,
          row.type,
          row.reason,
          row.userId,
          row.billId ?? null,
        ],
      ),
    increaseDrawer: (amount, movementId) =>
      db.query(
        "UPDATE cash_drawer SET balance=balance+$1,last_cash_movement=$2 WHERE id=(SELECT id FROM cash_drawer ORDER BY id LIMIT 1)",
        [amount, movementId],
      ),
    decreaseDrawer: (amount, movementId) =>
      db.query(
        "UPDATE cash_drawer SET balance=balance-$1,last_cash_movement=$2 WHERE id=(SELECT id FROM cash_drawer ORDER BY id LIMIT 1)",
        [amount, movementId],
      ),
    lockBillByNumber: async (invoiceNumber) =>
      (await db.query("SELECT * FROM bill WHERE invoice_number=$1 FOR UPDATE", [invoiceNumber]))
        .rows[0],
    paidForBill: async (billId) =>
      Number(
        (
          await db.query(
            "SELECT COALESCE(SUM(amount),0)::float8 AS paid FROM payment_history WHERE bill_id=$1",
            [billId],
          )
        ).rows[0].paid,
      ),
    updateBillStatus: (billId, status) =>
      db.query("UPDATE bill SET status=$1 WHERE id=$2", [status, billId]),
    getBill: async (billId) =>
      (await db.query("SELECT * FROM bill WHERE id=$1", [billId])).rows[0],
    getBillByNumber: async (invoiceNumber) =>
      (await db.query("SELECT * FROM bill WHERE invoice_number=$1", [invoiceNumber])).rows[0],
    deleteBill(billId, actor) {
      return runTransaction(async (client) => {
        const bill = (
          await client.query("SELECT * FROM bill WHERE id=$1 FOR UPDATE", [
            billId,
          ])
        ).rows[0];
        if (!bill) return null;
        const lines = (
          await client.query("SELECT * FROM sold_item WHERE bill_id=$1", [
            billId,
          ])
        ).rows;
        for (const line of lines) {
          await client.query("UPDATE product SET stock=stock+$1 WHERE id=$2", [
            line.quantity,
            line.product_id,
          ]);
          await client.query(
            "INSERT INTO stock_movement(id,type,quantity,product_id,user_id,bill_id) VALUES($1,'in',$2,$3,$4,$5)",
            [uuid(), line.quantity, line.product_id, actor.id, billId],
          );
        }
        const cash = (
          await client.query(
            "SELECT COALESCE(SUM(amount),0)::float8 AS total FROM cash_movement WHERE bill_id=$1 AND type='in'",
            [billId],
          )
        ).rows[0].total;
        if (Number(cash))
          await client.query(
            "UPDATE cash_drawer SET balance=balance-$1 WHERE id=(SELECT id FROM cash_drawer ORDER BY id LIMIT 1)",
            [cash],
          );
        await client.query(
          `UPDATE cash_drawer SET last_cash_movement=(SELECT id FROM cash_movement WHERE bill_id<>$1 ORDER BY date_time DESC LIMIT 1) WHERE last_cash_movement IN (SELECT id FROM cash_movement WHERE bill_id=$1)`,
          [billId],
        );
        await client.query("DELETE FROM cash_movement WHERE bill_id=$1", [
          billId,
        ]);
        await client.query("DELETE FROM payment_history WHERE bill_id=$1", [
          billId,
        ]);
        await client.query("DELETE FROM sold_item WHERE bill_id=$1", [billId]);
        await client.query("DELETE FROM stock_movement WHERE bill_id=$1", [
          billId,
        ]);
        await client.query("DELETE FROM bill WHERE id=$1", [billId]);
        return bill;
      });
    },
  };
}
export const billingRepository = createBillingRepository();
