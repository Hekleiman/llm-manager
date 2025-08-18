import { API_BASE } from "./api";

async function j<T>(r: Response): Promise<T> {
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<T>;
}

export type Me = { id: string; email: string };

export function me() {
  return fetch(`${API_BASE}/api/auth/me`, { credentials: "include" }).then((r) => j<Me>(r));
}

export function login(email: string, password: string) {
  return fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password })
  }).then((r) => j<Me>(r));
}

export function signup(email: string, password: string) {
  return fetch(`${API_BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password })
  }).then((r) => j<Me>(r));
}

export function logout() {
  return fetch(`${API_BASE}/api/auth/logout`, {
    method: "POST",
    credentials: "include"
  }).then((r) => {
    if (!r.ok && r.status !== 204) throw new Error("Logout failed");
  });
}
