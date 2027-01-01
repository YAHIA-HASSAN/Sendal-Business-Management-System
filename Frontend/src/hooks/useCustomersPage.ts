import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  createCustomer,
  getCustomers,
  updateCustomer,
} from "../services/customerService";
import {
  getInvoices as getInvoicesForCustomer,
  getBillDetails as loadBillDetails,
  recordBillPayment as saveBillPayment,
} from "../services/billingService";
import { useAuth } from "../auth/AuthContext";
import type { Customer, InvoiceSummary } from "../data/invoiceStore";
import type { ReceiptDetails } from "../components/InvoiceReceipt";

export function useCustomersPage() {
  const { user } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [bills, setBills] = useState<InvoiceSummary[]>([]);
  const [search, setSearch] = useState("");
  const [customerPage, setCustomerPage] = useState(1);
  const [billPage, setBillPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Customer>();
  const [details, setDetails] = useState<ReceiptDetails>();
  const [payingBill, setPayingBill] = useState<InvoiceSummary>();
  useEffect(() => {
    let active = true;
    getCustomers()
      .then((list) => {
        if (active) {
          setCustomers(list);
          if (list[0]) setSelectedId(list[0].id);
        }
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : "تعذر تحميل العملاء.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    getInvoicesForCustomer(selectedId)
      .then((result) => {
        if (active) setBills(result);
      })
      .catch((e: unknown) => {
        if (active)
          setError(
            e instanceof Error ? e.message : "تعذر تحميل فواتير العميل.",
          );
      });
    return () => {
      active = false;
    };
  }, [selectedId]);
  const selected = customers.find((customer) => customer.id === selectedId);
  const visible = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("ar");
    return customers.filter((customer) =>
      `${customer.name} ${customer.phoneNumber}`
        .toLocaleLowerCase("ar")
        .includes(q),
    );
  }, [customers, search]);
  const customerPageCount = Math.max(1, Math.ceil(visible.length / 3));
  const customerRows = visible.slice((customerPage - 1) * 3, customerPage * 3);
  const billPageCount = Math.max(1, Math.ceil(bills.length / 4));
  const billRows = bills.slice((billPage - 1) * 4, billPage * 4);
  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const name = String(f.get("name")).trim();
    const phoneNumber = String(f.get("phone")).trim();
    try {
      if (editing?.id) {
        const result = await updateCustomer({ ...editing, name, phoneNumber });
        setCustomers((all) =>
          all.map((c) => (c.id === result.id ? result : c)),
        );
        setSelectedId(result.id);
      } else {
        const result = await createCustomer({ name, phoneNumber });
        setCustomers((all) => [...all, result]);
        setSelectedId(result.id);
      }
      setEditing(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر حفظ العميل.");
    }
  }
  async function openBill(bill: InvoiceSummary) {
    try {
      setDetails(await loadBillDetails(bill.number));
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل الفاتورة.");
    }
  }
  async function payBill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payingBill || !user) return;
    const f = new FormData(event.currentTarget);
    try {
      await saveBillPayment(payingBill.number, {
        amount: Number(f.get("amount")),
        paymentMethod: String(f.get("method")),
        userId: user.id,
      });
      setPayingBill(undefined);
      setBills(await getInvoicesForCustomer(selectedId));
      if (details?.bill.invoice_number === payingBill.number)
        setDetails(await loadBillDetails(payingBill.number));
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تسجيل الدفعة.");
    }
  }
  return {
    customers,
    selectedId,
    setSelectedId,
    bills,
    search,
    setSearch,
    customerPage,
    setCustomerPage,
    billPage,
    setBillPage,
    loading,
    error,
    setError,
    editing,
    setEditing,
    details,
    setDetails,
    payingBill,
    setPayingBill,
    selected,
    visible,
    customerPageCount,
    customerRows,
    billPageCount,
    billRows,
    saveCustomer,
    openBill,
    payBill,
  };
}
