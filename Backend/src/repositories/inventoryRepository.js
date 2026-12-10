import { randomUUID } from "node:crypto";
import { transaction } from "../db/pool.js";

export function createInventoryRepository({
  runTransaction = transaction,
  uuid = randomUUID,
} = {}) {
  return {
    create(input, actor) {
      return runTransaction(async (db) => {
        const product = {
          id: `product-${uuid()}`,
          name: input.name.trim(),
          code: input.code.trim(),
          category: input.category,
          active: true,
          stock: input.stock,
          warranty: input.warranty ?? "",
        };
        await db.query(
          "INSERT INTO product(id,name,code,active,category,stock,warranty) VALUES($1,$2,$3,$4,$5,$6,$7)",
          [
            product.id,
            product.name,
            product.code,
            true,
            product.category,
            product.stock,
            product.warranty,
          ],
        );
        const now = new Date().toISOString();
        await db.query(
          "INSERT INTO selling_price_history(id,product_id,selling_price_per_each,datetime_of_price_update,user_id) VALUES($1,$2,$3,$4,$5)",
          [uuid(), product.id, input.selling_price, now, actor.id],
        );
        await db.query(
          "INSERT INTO buying_price_history(id,product_id,buying_price_per_each,datetime_of_price_update,user_id) VALUES($1,$2,$3,$4,$5)",
          [uuid(), product.id, input.buying_price, now, actor.id],
        );
        if (product.stock)
          await db.query(
            "INSERT INTO stock_movement(id,type,quantity,product_id,user_id) VALUES($1,'in',$2,$3,$4)",
            [uuid(), product.stock, product.id, actor.id],
          );
        return product;
      });
    },
    update(productId, input, actor) {
      return runTransaction(async (db) => {
        const product = (
          await db.query("SELECT * FROM product WHERE id=$1 FOR UPDATE", [
            productId,
          ])
        ).rows[0];
        if (!product) return null;
        for (const field of ["name", "code", "active", "category", "warranty"])
          if (field in input) product[field] = input[field];
        const delta = Number(input.stock_delta ?? 0);
        if (!Number.isInteger(delta) || product.stock + delta < 0)
          throw Object.assign(new Error("تغيير المخزون غير صالح."), {
            status: 400,
          });
        product.stock += delta;
        await db.query(
          "UPDATE product SET name=$1,code=$2,active=$3,category=$4,warranty=$5,stock=$6 WHERE id=$7",
          [
            product.name,
            product.code,
            product.active,
            product.category,
            product.warranty,
            product.stock,
            product.id,
          ],
        );
        if (delta)
          await db.query(
            "INSERT INTO stock_movement(id,type,quantity,product_id,user_id) VALUES($1,$2,$3,$4,$5)",
            [
              uuid(),
              delta > 0 ? "in" : "out",
              Math.abs(delta),
              product.id,
              actor.id,
            ],
          );
        const now = new Date().toISOString();
        if ("selling_price" in input)
          await db.query(
            "INSERT INTO selling_price_history(id,product_id,selling_price_per_each,datetime_of_price_update,user_id) VALUES($1,$2,$3,$4,$5)",
            [uuid(), product.id, input.selling_price, now, actor.id],
          );
        if ("buying_price" in input)
          await db.query(
            "INSERT INTO buying_price_history(id,product_id,buying_price_per_each,datetime_of_price_update,user_id) VALUES($1,$2,$3,$4,$5)",
            [uuid(), product.id, input.buying_price, now, actor.id],
          );
        return product;
      });
    },
  };
}
export const inventoryRepository = createInventoryRepository();
