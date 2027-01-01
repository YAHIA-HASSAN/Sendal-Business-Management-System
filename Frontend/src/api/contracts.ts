import type { BillRecord, User } from "../data/invoiceStore";

export type ApiUser = User & {
  start_date?: string;
  salary?: number;
  mobile_number?: string;
};
export type ApiProduct = {
  id: string;
  name: string;
  code: string;
  active: boolean;
  category: string;
  stock: number;
  warranty: string;
};
export type ApiPrice = {
  id: string;
  product_id: string;
  selling_price_per_each: number;
  datetime_of_price_update: string;
  user_id: string;
};
export type ApiCustomer = { id: string; name: string; phone_number: string };
export type ApiBill = {
  id: string;
  invoice_number: number;
  issue_datetime: string;
  status: BillRecord["status"];
  seller_id: string;
  buyer_id: string | null;
  notes: string;
  amount: number;
  discount_amount: number;
};
export type ApiPayment = {
  id: string;
  amount: number;
  payment_method: string;
  datetime: string;
  bill_id: string;
};
export type ApiDrawer = {
  id: string;
  balance: number;
  last_cash_movement: string | null;
};
export type CashMovement = {
  id: string;
  date_time: string;
  amount: number;
  type: "in" | "out";
  reason: string;
  user_id: string;
  bill_id: string | null;
};
export type ProductInput = {
  name: string;
  code: string;
  category: string;
  stock: number;
  warranty: string;
  selling_price: number;
  buying_price: number;
  user_id: string;
};
export type UserInput = {
  name: string;
  username: string;
  password: string;
  role: "seller" | "admin";
  start_date: string;
  salary: number;
  mobile_number: string;
};
