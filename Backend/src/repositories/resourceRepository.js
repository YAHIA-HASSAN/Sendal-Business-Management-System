import { randomUUID } from "node:crypto";
import { pool } from "../db/pool.js";
import { resourceDefinitions } from "../domain/resourceDefinitions.js";
const fixedColumns = {
  users: [
    "id",
    "username",
    "password_hashed",
    "role",
    "name",
    "start_date",
    "salary",
    "mobile_number",
  ],
  customers: ["id", "name", "phone_number"],
  categories: ["name"],
  products: ["id", "name", "code", "active", "category", "stock", "warranty"],
};
const safeUser = ({ password_hashed: _hash, ...user }) => user;

export const resourceRepository = {
  async list(resource, query) {
    const def = resourceDefinitions[resource];
    if (!def) return null;
    const columns =
      fixedColumns[resource] ??
      (
        await pool.query(
          `PRAGMA table_info(${def.table.replaceAll('"', '')})`,
        )
      ).rows.map((row) => row.name);
    const params = [];
    const clauses = [];
    for (const [key, value] of Object.entries(query))
      if (columns.includes(key)) {
        params.push(value);
        clauses.push(`"${key}"=$${params.length}`);
      }
    const sort = columns.includes(query._sort) ? query._sort : def.key;
    const order = query._order === "desc" ? "DESC" : "ASC";
    let sql = `SELECT * FROM ${def.table}${clauses.length ? ` WHERE ${clauses.join(" AND ")}` : ""} ORDER BY "${sort}" ${order}`;
    if (Number(query._limit) > 0) {
      params.push(Number(query._limit));
      sql += ` LIMIT $${params.length}`;
      if (query._page) {
        params.push(
          (Math.max(1, Number(query._page)) - 1) * Number(query._limit),
        );
        sql += ` OFFSET $${params.length}`;
      }
    }
    const rows = (await pool.query(sql, params)).rows;
    return resource === "users" ? rows.map(safeUser) : rows;
  },
  async getBill(invoiceNumber) {
    return (await pool.query("SELECT * FROM bill WHERE invoice_number=$1", [invoiceNumber])).rows[0];
  },
  async createCategory(name) {
    return (
      await pool.query("INSERT INTO category(name) VALUES($1) RETURNING *", [
        name,
      ])
    ).rows[0];
  },
  async createCustomer(input) {
    return (
      await pool.query(
        "INSERT INTO customer(id,name,phone_number) VALUES($1,$2,$3) RETURNING *",
        [
          input.id ?? `customer-${randomUUID()}`,
          input.name,
          input.phone_number,
        ],
      )
    ).rows[0];
  },
  async createUser(input) {
    return (
      await pool.query(
        'INSERT INTO "user"(id,username,password_hashed,role,name,start_date,salary,mobile_number) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [
          input.id ?? `user-${randomUUID()}`,
          input.username,
          input.password_hashed,
          input.role,
          input.name,
          input.start_date,
          input.salary,
          input.mobile_number,
        ],
      )
    ).rows[0];
  },
  async update(resource, id, patch) {
    const table = resource === "users" ? '"user"' : "customer";
    const allowed =
      resource === "users"
        ? [
            "name",
            "username",
            "role",
            "start_date",
            "salary",
            "mobile_number",
            "password_hashed",
          ]
        : ["name", "phone_number"];
    const keys = Object.keys(patch).filter((key) => allowed.includes(key));
    if (!keys.length) return null;
    const values = keys.map((key) => patch[key]);
    const sets = keys.map((key, index) => `"${key}"=$${index + 1}`);
    values.push(id);
    return (
      await pool.query(
        `UPDATE ${table} SET ${sets.join(",")} WHERE id=$${values.length} RETURNING *`,
        values,
      )
    ).rows[0];
  },
  async delete(resource, id) {
    if (resource === "products")
      return (
        await pool.query(
          "UPDATE product SET active=false WHERE id=$1 RETURNING *",
          [id],
        )
      ).rows[0];
    const table = resource === "users" ? '"user"' : "customer";
    return (
      await pool.query(`DELETE FROM ${table} WHERE id=$1 RETURNING *`, [id])
    ).rows[0];
  },
  async impactedBills(productId) {
    return (
      await pool.query(
        "SELECT DISTINCT b.invoice_number FROM bill b JOIN sold_item s ON s.bill_id=b.id WHERE s.product_id=$1 ORDER BY b.invoice_number",
        [productId],
      )
    ).rows.map((row) => row.invoice_number);
  },
};
