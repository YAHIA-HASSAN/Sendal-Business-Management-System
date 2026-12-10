import { getInvoices } from "./billingService";
import { getCashDrawer } from "./cashService";
import { getProducts } from "./inventoryService";

export async function getDashboardData() {
  const [invoices, products, cashDrawer] = await Promise.all([
    getInvoices(),
    getProducts(),
    getCashDrawer(),
  ]);
  return {
    invoices,
    products,
    cashDrawer,
    revenue: invoices.reduce((sum, invoice) => sum + invoice.paid, 0),
    outstanding: invoices.reduce((sum, invoice) => sum + invoice.remaining, 0),
    lowStock: products.filter((product) => product.stock <= 5),
  };
}
