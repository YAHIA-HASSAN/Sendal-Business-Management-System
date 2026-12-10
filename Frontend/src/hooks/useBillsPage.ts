import { useCallback, useEffect, useState } from "react";
import { getCashDrawer } from "../services/cashService";
import { getInvoices } from "../services/billingService";
import type { CashDrawerRecord, InvoiceSummary } from "../data/invoiceStore";

export function useBillsPage() {
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [cashDrawer, setCashDrawer] = useState<CashDrawerRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextInvoices, nextDrawer] = await Promise.all([
        getInvoices(),
        getCashDrawer(),
      ]);
      setInvoices(nextInvoices);
      setCashDrawer(nextDrawer);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل الفواتير.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([getInvoices(), getCashDrawer()])
      .then(([nextInvoices, nextDrawer]) => {
        if (active) {
          setInvoices(nextInvoices);
          setCashDrawer(nextDrawer);
        }
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : "تعذر تحميل الفواتير.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return { invoices, cashDrawer, loading, error, refresh };
}
