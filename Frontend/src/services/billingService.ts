import { json, request } from "../api/http";
import type {
  ApiBill,
  ApiCustomer,
  ApiPayment,
  ApiProduct,
} from "../api/contracts";
import type {
  BillRecord,
  InvoiceLine,
  InvoiceSummary,
  Payment,
} from "../data/invoiceStore";

export async function getInvoices(
  customerId?: string,
): Promise<InvoiceSummary[]> {
  const [bills, customers, payments] = await Promise.all([
    request<ApiBill[]>("/bills?_sort=issue_datetime&_order=desc"),
    request<ApiCustomer[]>("/customers"),
    request<ApiPayment[]>("/paymentHistory"),
  ]);
  return bills
    .filter((bill) => customerId === undefined || bill.buyer_id === customerId)
    .map((bill) => {
      const paid = payments
        .filter((payment) => payment.bill_id === bill.id)
        .reduce((sum, payment) => sum + payment.amount, 0);
      return {
        id: bill.id,
        number: bill.invoice_number,
        issueDate: bill.issue_datetime.slice(0, 10),
        amount: bill.amount,
        discountAmount: bill.discount_amount,
        customerId: bill.buyer_id,
        customerName:
          customers.find((customer) => customer.id === bill.buyer_id)?.name ??
          "عميل نقدي",
        paid,
        remaining: Math.max(0, bill.amount - paid),
        status: bill.status,
      };
    });
}
export async function getBillDetails(invoiceNumber: number | string) {
  const bill = await request<ApiBill>(`/bills/${encodeURIComponent(invoiceNumber)}`);
  const [items, payments, products] = await Promise.all([
    request<
      Array<{
        id: string;
        product_id: string;
        bill_id: string;
        quantity: number;
        price_per_each: number;
      }>
    >(`/soldItems?bill_id=${encodeURIComponent(bill.id)}`),
    request<ApiPayment[]>(
      `/paymentHistory?bill_id=${encodeURIComponent(bill.id)}`,
    ),
    request<ApiProduct[]>("/products"),
  ]);
  return {
    bill,
    items: items.map((item) => ({
      id: item.id,
      name:
        products.find((product) => product.id === item.product_id)?.name ??
        "منتج",
      quantity: item.quantity,
      price: item.price_per_each,
    })),
    payments,
  };
}
export async function issueInvoice(input: {
  sellerId: string;
  customerId: string | null;
  items: InvoiceLine[];
  payments: Payment[];
  discountAmount: number;
  discountApprovalToken?: string;
  warranty: string;
  notes: string;
}) {
  const notes = [
    input.warranty.trim() ? `الضمان: ${input.warranty.trim()}` : "",
    input.notes.trim(),
  ]
    .filter(Boolean)
    .join("\n");
  return request<BillRecord>(
    "/bills/issue",
    json("POST", {
      seller_id: input.sellerId,
      buyer_id: input.customerId,
      items: input.items.map((item) => ({
        product_id: item.productId,
        quantity: item.quantity,
        price_per_each: item.unitPrice,
      })),
      payments: input.payments.map((payment) => ({
        payment_method: payment.method,
        amount: payment.amount,
      })),
      discount_amount: input.discountAmount,
      discount_approval_token: input.discountApprovalToken,
      notes,
    }),
  );
}
export const recordBillPayment = (
  invoiceNumber: number | string,
  input: { amount: number; paymentMethod: string; userId: string },
) =>
  request(
    `/bills/${encodeURIComponent(invoiceNumber)}/payments`,
    json("POST", {
      amount: input.amount,
      payment_method: input.paymentMethod,
      user_id: input.userId,
    }),
  );
