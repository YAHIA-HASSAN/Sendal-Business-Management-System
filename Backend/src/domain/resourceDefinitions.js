export const resourceDefinitions = {
  users: { table: '"user"', key: "id" },
  customers: { table: "customer", key: "id" },
  categories: { table: "category", key: "name" },
  products: { table: "product", key: "id" },
  sellingPriceHistory: { table: "selling_price_history", key: "id" },
  buyingPriceHistory: { table: "buying_price_history", key: "id" },
  bills: { table: "bill", key: "invoice_number" },
  soldItems: { table: "sold_item", key: "id" },
  paymentHistory: { table: "payment_history", key: "id" },
  cashMovements: { table: "cash_movement", key: "id" },
  stockMovements: { table: "stock_movement", key: "id" },
  cashDrawers: { table: "cash_drawer", key: "id" },
};

export const adminReadResources = new Set([
  "users",
  "categories",
  "buyingPriceHistory",
  "cashMovements",
  "stockMovements",
]);
