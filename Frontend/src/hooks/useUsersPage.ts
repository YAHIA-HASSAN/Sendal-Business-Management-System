import { useEffect, useState, type FormEvent } from "react";
import { createUser, getUsers } from "../services/userService";
import type { ApiUser, UserInput } from "../api/contracts";

export function useUsersPage() {
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const pageCount = Math.max(1, Math.ceil(users.length / 7));
  const pageUsers = users.slice((page - 1) * 7, page * 7);
  useEffect(() => {
    let active = true;
    getUsers()
      .then((result) => {
        if (active) setUsers(result);
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : "تعذر تحميل المستخدمين.");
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
    const f = new FormData(event.currentTarget);
    const input: UserInput = {
      name: String(f.get("name")).trim(),
      username: String(f.get("username")).trim(),
      password: String(f.get("password")),
      role: String(f.get("role")) as UserInput["role"],
      start_date: String(f.get("start_date")),
      salary: Number(f.get("salary")),
      mobile_number: String(f.get("mobile_number")),
    };
    setSaving(true);
    setError("");
    try {
      const created = await createUser(input);
      setUsers((list) => [...list, created]);
      setPage(Math.ceil((users.length + 1) / 7));
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر إضافة المستخدم.");
    } finally {
      setSaving(false);
    }
  }
  return {
    users,
    page,
    setPage,
    loading,
    error,
    open,
    setOpen,
    saving,
    pageCount,
    pageUsers,
    submit,
  };
}
