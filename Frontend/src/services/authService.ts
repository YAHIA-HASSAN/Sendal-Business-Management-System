import { json, request } from "../api/http";
import type { ApiUser } from "../api/contracts";

export const login = (username: string, password: string) =>
  request<{ token: string; user: ApiUser }>(
    "/auth/login",
    json("POST", { username, password }),
  );
export const approveDiscount = (
  username: string,
  password: string,
  amount: number,
  subtotal: number,
) =>
  request<{ approval_token: string }>(
    "/auth/approve-discount",
    json("POST", { username, password, amount, subtotal }),
  );
