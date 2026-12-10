import { json, request } from "../api/http";
import type { ApiPrice, ApiProduct, ProductInput } from "../api/contracts";
import type { Category, Product } from "../data/invoiceStore";

type ApiCost = {
  product_id: string;
  buying_price_per_each: number;
  datetime_of_price_update: string;
};
function latest<
  T extends { product_id: string; datetime_of_price_update: string },
>(rows: T[], productId: string) {
  return rows
    .filter((row) => row.product_id === productId)
    .sort((a, b) =>
      b.datetime_of_price_update.localeCompare(a.datetime_of_price_update),
    )[0];
}
function mapProduct(
  product: ApiProduct,
  selling?: ApiPrice,
  buyingPrice = 0,
): Product {
  return {
    id: product.id,
    name: product.name,
    code: product.code,
    categoryId: product.category,
    stock: product.stock,
    active: product.active,
    unitPrice: selling?.selling_price_per_each ?? 0,
    buyingPrice,
    warranty: product.warranty,
  };
}
export async function getInventoryProducts(): Promise<Product[]> {
  const [products, prices, costs] = await Promise.all([
    request<ApiProduct[]>("/products"),
    request<ApiPrice[]>("/sellingPriceHistory"),
    request<ApiCost[]>("/buyingPriceHistory"),
  ]);
  return products.map((product) =>
    mapProduct(
      product,
      latest(prices, product.id),
      latest(costs, product.id)?.buying_price_per_each ?? 0,
    ),
  );
}
export async function getProducts(): Promise<Product[]> {
  const [products, prices] = await Promise.all([
    request<ApiProduct[]>("/products"),
    request<ApiPrice[]>("/sellingPriceHistory"),
  ]);
  return products
    .filter((product) => product.active)
    .map((product) => mapProduct(product, latest(prices, product.id)));
}
export async function getCategories(): Promise<Category[]> {
  return (await request<Array<{ name: string }>>("/categories")).map(
    ({ name }) => ({ id: name, name }),
  );
}
export async function createCategory(name: string): Promise<Category> {
  const row = await request<{ name: string }>(
    "/categories",
    json("POST", { name }),
  );
  return { id: row.name, name: row.name };
}
export async function createProduct(input: ProductInput): Promise<void> {
  await request<ApiProduct>("/inventory/products", json("POST", input));
}
export async function updateProduct(
  id: string,
  input: Partial<ProductInput> & { active?: boolean; stock_delta?: number },
): Promise<void> {
  await request<ApiProduct>(
    `/inventory/products/${encodeURIComponent(id)}`,
    json("PATCH", input),
  );
}
