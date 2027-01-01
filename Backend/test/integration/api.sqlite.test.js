import test, { after, before, beforeEach, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";
import request from "supertest";

describe("Express/SQLite API integration", () => {
    let pool;
    let app;
    let sellerToken;
    let adminToken;
    let testDirectory;
    before(async () => {
      testDirectory = await mkdtemp(path.join(os.tmpdir(), "sendal-api-test-"));
      process.env.DATABASE_PATH = path.join(testDirectory, "sendal_test.sqlite");
      process.env.JWT_SECRET = "sendal-test-secret-only-for-isolated-tests";
      const databaseModule = await import("../../src/db/pool.js");
      pool = databaseModule.pool;
      const { migrateDatabase } = await import("../../src/db/migrate.js");
      await migrateDatabase();
      ({ app } = await import("../../src/app.js"));
    });
    beforeEach(async () => {
      for (const table of ["cash_drawer", "cash_movement", "stock_movement", "payment_history", "sold_item", "bill", "selling_price_history", "buying_price_history", "product", "customer", "category", '"user"']) {
        await pool.query(`DELETE FROM ${table}`);
      }
      const hash = await bcrypt.hash("test123", 4);
      await pool.query(
        'INSERT INTO "user"(id,username,password_hashed,role,name,start_date,salary,mobile_number) VALUES($1,$2,$3,$4,$5,CURRENT_DATE,0,$6),($7,$8,$3,$9,$10,CURRENT_DATE,0,$11)',
        [
          "admin-test",
          "admin",
          hash,
          "admin",
          "مدير اختبار",
          "01000000000",
          "seller-test",
          "seller",
          "seller",
          "بائع اختبار",
          "01000000001",
        ],
      );
      await pool.query("INSERT INTO category(name) VALUES($1)", ["أجهزة"]);
      await pool.query(
        "INSERT INTO customer(id,name,phone_number) VALUES($1,$2,$3)",
        ["customer-test", "عميل اختبار", "01000000002"],
      );
      await pool.query(
        "INSERT INTO product(id,name,code,active,category,stock,warranty) VALUES($1,$2,$3,true,$4,5,$5)",
        ["product-test", "منتج اختبار", "P-TEST", "أجهزة", "أسبوع"],
      );
      await pool.query(
        "INSERT INTO selling_price_history(id,product_id,selling_price_per_each,datetime_of_price_update,user_id) VALUES($1,$2,100,now(),$3)",
        ["price-test", "product-test", "admin-test"],
      );
      await pool.query(
        "INSERT INTO cash_drawer(id,balance) VALUES('drawer-test',0)",
      );
      const seller = (
        await request(app)
          .post("/api/auth/login")
          .send({ username: "seller", password: "test123" })
      ).body;
      const admin = (
        await request(app)
          .post("/api/auth/login")
          .send({ username: "admin", password: "test123" })
      ).body;
      sellerToken = seller.token;
      adminToken = admin.token;
    });
    after(async () => {
      await pool?.end();
      if (testDirectory) await rm(testDirectory, { recursive: true, force: true });
    });

    test("issues a partial invoice and updates sold items, stock movements, cash movement, and drawer together", async () => {
      const response = await request(app)
        .post("/api/bills/issue")
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({
          buyer_id: "customer-test",
          items: [
            { product_id: "product-test", quantity: 2, price_per_each: 100 },
          ],
          payments: [{ payment_method: "cash", amount: 50 }],
          discount_amount: 0,
        });
      assert.equal(response.status, 201);
      assert.equal(response.body.status, "partial");
      assert.equal(Number(response.body.amount), 200);
      const stock = (
        await pool.query("SELECT stock FROM product WHERE id=$1", [
          "product-test",
        ])
      ).rows[0].stock;
      const sold = (
        await pool.query(
          "SELECT quantity,price_per_each FROM sold_item WHERE bill_id=$1",
          [response.body.id],
        )
      ).rows[0];
      const moves = (
        await pool.query(
          "SELECT type,quantity FROM stock_movement WHERE bill_id=$1",
          [response.body.id],
        )
      ).rows;
      const paid = (
        await pool.query(
          "SELECT SUM(amount)::float8 amount FROM payment_history WHERE bill_id=$1",
          [response.body.id],
        )
      ).rows[0].amount;
      const drawer = (
        await pool.query(
          "SELECT balance::float8 balance FROM cash_drawer WHERE id=$1",
          ["drawer-test"],
        )
      ).rows[0].balance;
      assert.equal(stock, 3);
      assert.equal(sold.quantity, 2);
      assert.equal(Number(sold.price_per_each), 100);
      assert.deepEqual(moves, [{ type: "out", quantity: 2 }]);
      assert.equal(paid, 50);
      assert.equal(drawer, 50);
    });
    test("rolls back an insufficient-stock invoice and rejects an unapproved discount", async () => {
      const headers = { Authorization: `Bearer ${sellerToken}` };
      const stockFailure = await request(app)
        .post("/api/bills/issue")
        .set(headers)
        .send({
          items: [
            { product_id: "product-test", quantity: 6, price_per_each: 100 },
          ],
          payments: [{ payment_method: "cash", amount: 10 }],
          discount_amount: 0,
        });
      assert.equal(stockFailure.status, 409);
      const discountFailure = await request(app)
        .post("/api/bills/issue")
        .set(headers)
        .send({
          items: [
            { product_id: "product-test", quantity: 1, price_per_each: 100 },
          ],
          payments: [],
          discount_amount: 10,
        });
      assert.equal(discountFailure.status, 403);
      assert.equal(
        Number(
          (
            await pool.query("SELECT stock FROM product WHERE id=$1", [
              "product-test",
            ])
          ).rows[0].stock,
        ),
        5,
      );
      assert.equal(
        Number(
          (await pool.query("SELECT COUNT(*)::int count FROM bill")).rows[0]
            .count,
        ),
        0,
      );
      assert.equal(
        Number(
          (await pool.query("SELECT COUNT(*)::int count FROM cash_movement"))
            .rows[0].count,
        ),
        0,
      );
    });
    test("requires an admin discount approval token and preserves the discounted total", async () => {
      const approval = await request(app)
        .post("/api/auth/approve-discount")
        .send({
          username: "admin",
          password: "test123",
          amount: 10,
          subtotal: 100,
        });
      assert.equal(approval.status, 200);
      const issued = await request(app)
        .post("/api/bills/issue")
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({
          items: [
            { product_id: "product-test", quantity: 1, price_per_each: 100 },
          ],
          payments: [{ payment_method: "wallet", amount: 90 }],
          discount_amount: 10,
          discount_approval_token: approval.body.approval_token,
        });
      assert.equal(issued.status, 201);
      assert.equal(Number(issued.body.amount), 90);
      assert.equal(Number(issued.body.discount_amount), 10);
      assert.equal(issued.body.status, "paid");
    });
    test("requires admin permission for user data and cash withdrawals", async () => {
      const deniedUsers = await request(app)
        .get("/api/users")
        .set("Authorization", `Bearer ${sellerToken}`);
      assert.equal(deniedUsers.status, 403);
      const allowedUsers = await request(app)
        .get("/api/users")
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(allowedUsers.status, 200);
      const deniedWithdrawal = await request(app)
        .post("/api/cash-movements/withdraw")
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({ amount: 1, reason: "test" });
      assert.equal(deniedWithdrawal.status, 403);
    });
    test("rejects overpayment and keeps non-cash payments out of the drawer", async () => {
      const issued = await request(app)
        .post("/api/bills/issue")
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({
          items: [
            { product_id: "product-test", quantity: 1, price_per_each: 100 },
          ],
          payments: [],
          discount_amount: 0,
        });
      const overpaid = await request(app)
        .post(`/api/bills/${issued.body.invoice_number}/payments`)
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({ amount: 101, payment_method: "cash" });
      assert.equal(overpaid.status, 400);
      const wallet = await request(app)
        .post(`/api/bills/${issued.body.invoice_number}/payments`)
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({ amount: 60, payment_method: "wallet" });
      assert.equal(wallet.status, 201);
      assert.equal(
        Number(
          (
            await pool.query(
              "SELECT balance::float8 balance FROM cash_drawer WHERE id='drawer-test'",
            )
          ).rows[0].balance,
        ),
        0,
      );
      const cash = await request(app)
        .post(`/api/bills/${issued.body.invoice_number}/payments`)
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({ amount: 40, payment_method: "cash" });
      assert.equal(cash.status, 201);
      assert.equal(
        (
          await pool.query("SELECT status FROM bill WHERE id=$1", [
            issued.body.id,
          ])
        ).rows[0].status,
        "paid",
      );
      const withdrawal = await request(app)
        .post("/api/cash-movements/withdraw")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ amount: 20, reason: "مصروف اختبار" });
      assert.equal(withdrawal.status, 201);
      assert.equal(
        Number(
          (
            await pool.query(
              "SELECT balance::float8 balance FROM cash_drawer WHERE id='drawer-test'",
            )
          ).rows[0].balance,
        ),
        20,
      );
    });
    test("admin invoice deletion restores stock and removes its cash effect atomically", async () => {
      const issued = await request(app)
        .post("/api/bills/issue")
        .set("Authorization", `Bearer ${sellerToken}`)
        .send({
          items: [
            { product_id: "product-test", quantity: 1, price_per_each: 100 },
          ],
          payments: [{ payment_method: "cash", amount: 40 }],
          discount_amount: 0,
        });
      assert.equal(issued.status, 201);
      const deleted = await request(app)
        .delete(`/api/bills/${issued.body.invoice_number}`)
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(deleted.status, 200);
      assert.equal(
        Number(
          (
            await pool.query("SELECT stock FROM product WHERE id=$1", [
              "product-test",
            ])
          ).rows[0].stock,
        ),
        5,
      );
      assert.equal(
        Number(
          (
            await pool.query(
              "SELECT balance::float8 balance FROM cash_drawer WHERE id='drawer-test'",
            )
          ).rows[0].balance,
        ),
        0,
      );
      assert.equal(
        Number(
          (await pool.query("SELECT COUNT(*)::int count FROM bill")).rows[0]
            .count,
        ),
        0,
      );
    });
  },
);
