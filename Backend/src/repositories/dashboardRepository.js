import { pool } from "../db/pool.js";

export const dashboardRepository = {
  async summary() {
    const [sales, balances, lowStock, recent] = await Promise.all([
      pool.query(
        "SELECT COALESCE(SUM(amount),0) AS total FROM bill WHERE issue_datetime >= strftime('%Y-%m-01T00:00:00.000Z','now')",
      ),
      pool.query(
        "SELECT COALESCE(SUM(amount-COALESCE(paid,0)),0)::float8 AS total FROM bill b LEFT JOIN (SELECT bill_id,SUM(amount) paid FROM payment_history GROUP BY bill_id) p ON p.bill_id=b.id",
      ),
      pool.query(
        "SELECT p.*, COALESCE((SELECT selling_price_per_each FROM selling_price_history WHERE product_id=p.id ORDER BY datetime_of_price_update DESC LIMIT 1),0) AS selling_price FROM product p WHERE p.active=1 AND p.stock<=5 ORDER BY p.stock",
      ),
      pool.query("SELECT * FROM bill ORDER BY issue_datetime DESC LIMIT 8"),
    ]);
    return {
      sales: sales.rows[0].total,
      outstanding: balances.rows[0].total,
      low_stock: lowStock.rows,
      recent_bills: recent.rows,
    };
  },
};
