import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  createExpense,
  getCashDrawer,
  getCashMovements,
} from "../services/cashService";
import { useAuth } from "../auth/AuthContext";
import type { CashMovement } from "../api/contracts";
import type { CashDrawerRecord } from "../data/invoiceStore";

export function useExpensesPage() {
  const { user } = useAuth();
  const [drawer, setDrawer] = useState<CashDrawerRecord | null>(null);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const expenses = useMemo(
    () => movements.filter((movement) => movement.type === "out"),
    [movements],
  );
  const pageCount = Math.max(1, Math.ceil(expenses.length / pageSize));
  const visibleExpenses = expenses.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextDrawer, nextMovements] = await Promise.all([
        getCashDrawer(),
        getCashMovements(),
      ]);
      setDrawer(nextDrawer);
      setMovements(nextMovements);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل المصروفات.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([getCashDrawer(), getCashMovements()])
      .then(([nextDrawer, nextMovements]) => {
        if (active) {
          setDrawer(nextDrawer);
          setMovements(nextMovements);
        }
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : "تعذر تحميل المصروفات.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await createExpense({
        amount: Number(form.get("amount")),
        reason: String(form.get("reason")).trim(),
        userId: user.id,
      });
      formElement.reset();
      setNotice("تم تسجيل حركة السحب وتحديث رصيد الخزنة.");
      setPage(1);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تسجيل المصروف.");
    } finally {
      setSaving(false);
    }
  }
  return {
    drawer,
    expenses,
    loading,
    saving,
    error,
    setError,
    notice,
    page,
    setPage,
    pageCount,
    visibleExpenses,
    refresh,
    submit,
  };
}
