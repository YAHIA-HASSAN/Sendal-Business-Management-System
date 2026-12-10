import { json, request } from "../api/http";
import type { ApiCustomer } from "../api/contracts";
import type { Customer } from "../data/invoiceStore";

const toCustomer = (customer: ApiCustomer): Customer => ({
  id: customer.id,
  name: customer.name,
  phoneNumber: customer.phone_number,
});
export async function getCustomers(): Promise<Customer[]> {
  return (await request<ApiCustomer[]>("/customers")).map(toCustomer);
}
export async function createCustomer(
  input: Omit<Customer, "id">,
): Promise<Customer> {
  return toCustomer(
    await request<ApiCustomer>(
      "/customers",
      json("POST", { name: input.name, phone_number: input.phoneNumber }),
    ),
  );
}
export async function updateCustomer(customer: Customer): Promise<Customer> {
  return toCustomer(
    await request<ApiCustomer>(
      `/customers/${encodeURIComponent(customer.id)}`,
      json("PATCH", {
        name: customer.name,
        phone_number: customer.phoneNumber,
      }),
    ),
  );
}
export const deleteCustomer = (id: string) =>
  request(`/customers/${encodeURIComponent(id)}`, json("DELETE"));
