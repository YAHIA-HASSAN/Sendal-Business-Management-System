import { useEffect, useState } from "react";
import { getDashboardData } from "../services/dashboardService";
import type { InvoiceSummary, Product } from "../data/invoiceStore";

export type DashboardData = {
  invoices: InvoiceSummary[];
  products: Product[];
  revenue: number;
  outstanding: number;
  lowStock: Product[];
};
export function useHomePage() {
  const [data, setData] = useState<DashboardData>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getDashboardData()
      .then((value) => {
        if (active) setData(value);
      })
      .catch((failure: unknown) => {
        if (active)
          setError(
            failure instanceof Error
              ? failure.message
              : "تعذر تحميل ملخص المتجر.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  return { data, error };
}
