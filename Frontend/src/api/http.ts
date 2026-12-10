export function getSessionToken(): string | null {
  return (
    sessionStorage.getItem("sendal.demo-token") ??
    localStorage.getItem("sendal.demo-token")
  );
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const apiBase = window.sendalDesktop?.apiBase ?? "/api";
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  const token = getSessionToken();
  if (token && !path.startsWith("/auth/login"))
    headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${apiBase}${path}`, { ...init, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!response.ok)
    throw new Error(data?.message ?? `تعذر تنفيذ الطلب (${response.status}).`);
  return data as T;
}

export const json = (method: string, data?: unknown): RequestInit => ({
  method,
  ...(data === undefined ? {} : { body: JSON.stringify(data) }),
});
