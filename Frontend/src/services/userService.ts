import { json, request } from "../api/http";
import type { ApiUser, UserInput } from "../api/contracts";

export const getUsers = () => request<ApiUser[]>("/users");
export const createUser = (user: UserInput) =>
  request<ApiUser>("/users", json("POST", user));
export const updateUser = (id: string, input: Partial<UserInput>) =>
  request<ApiUser>(`/users/${encodeURIComponent(id)}`, json("PATCH", input));
export const deleteUser = (id: string) =>
  request(`/users/${encodeURIComponent(id)}`, json("DELETE"));
