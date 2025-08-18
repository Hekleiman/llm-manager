export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

async function j<T>(r: Response): Promise<T> {
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<T>;
}

export async function getHealth() {
  const r = await fetch(`${API_BASE}/api/health`, { credentials: "include" });
  return j(r);
}

export async function getHardware() {
  const r = await fetch(`${API_BASE}/api/hardware`, { credentials: "include" });
  return j(r);
}

export async function getAvailableModels() {
  const r = await fetch(`${API_BASE}/api/models/available`, { credentials: "include" });
  return j(r);
}

export async function getInstalledModels() {
  const r = await fetch(`${API_BASE}/api/models/installed`, { credentials: "include" });
  return j(r);
}

export async function getOllamaStatus() {
  const r = await fetch(`${API_BASE}/api/ollama/status`, { credentials: "include" });
  return j<{ url: string; hasBinary: boolean; running: boolean; status: number | null }>(r);
}

export async function startOllama() {
  const r = await fetch(`${API_BASE}/api/ollama/start`, {
    method: "POST",
    credentials: "include"
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<{ started: true; pid?: number }>;
}

export function installModel(name: string) {
  return fetch(`${API_BASE}/api/models/install`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name })
  }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("install failed"))));
}

export function uninstallModel(name: string) {
  return fetch(`${API_BASE}/api/models/${encodeURIComponent(name)}`, {
    method: "DELETE",
    credentials: "include"
  }).then((r) => {
    if (!r.ok && r.status !== 204) throw new Error("uninstall failed");
  });
}

export function selectModel(name: string) {
  return fetch(`${API_BASE}/api/models/select`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name })
  }).then((r) => j<{ selected: string }>(r));
}
