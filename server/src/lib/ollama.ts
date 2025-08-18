import { request } from "undici";
import { spawn } from "node:child_process";

export const DEFAULT_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
export const OLLAMA_BIN = process.env.OLLAMA_BIN || "ollama";

export async function ollamaHealth(timeoutMs = 1200) {
  try {
    const ac = new AbortController();
    const id = setTimeout(() => ac.abort(), timeoutMs);
    const res = await request(`${DEFAULT_URL}/api/tags`, { method: "GET", signal: ac.signal });
    clearTimeout(id);
    return { ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function listInstalledViaApi(): Promise<string[]> {
  try {
    const res = await request(`${DEFAULT_URL}/api/tags`, { method: "GET" });
    if (res.statusCode !== 200) return [];
    const body = await res.body.json();
    return (body?.models || []).map((m: any) => m?.model).filter(Boolean);
  } catch {
    return [];
  }
}

export type PullProgress = { status: string; percent?: number };

export function pullModelViaCli(
  name: string,
  onProgress: (ev: PullProgress) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(OLLAMA_BIN, ["pull", name], { env: process.env });

    const handle = (buf: Buffer) => {
      const text = buf.toString();
      const m = text.match(/(\d{1,3})\s*%/);
      const percent = m ? Math.min(100, Number(m[1])) : undefined;
      onProgress({ status: text.trim(), percent });
    };
    child.stdout.on("data", handle);
    child.stderr.on("data", handle);

    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ollama pull exited with code ${code}`))));
    child.on("error", (err) => reject(err));
  });
}

export function deleteModelViaCli(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(OLLAMA_BIN, ["rm", name], { env: process.env });
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ollama rm exited with code ${code}`))));
    child.on("error", (err) => reject(err));
  });
}

export async function hasOllamaBinary(): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(OLLAMA_BIN, ["--version"], { env: process.env });
    child.on("error", () => resolve(false));
    child.on("close", (code) => resolve(code === 0));
  });
}

export async function startOllamaServe(): Promise<{ ok: boolean; pid?: number; error?: string }> {
  const h = await ollamaHealth(600);
  if (h.ok) return { ok: true };

  const binOk = await hasOllamaBinary();
  if (!binOk) return { ok: false, error: "Ollama binary not found. Install Ollama or set OLLAMA_BIN." };

  try {
    const child = spawn(OLLAMA_BIN, ["serve"], {
      env: process.env,
      detached: true,
      stdio: "ignore"
    });
    child.unref();

    await new Promise((r) => setTimeout(r, 700));
    const h2 = await ollamaHealth(1000);
    return { ok: !!h2.ok, pid: child.pid, error: h2.ok ? undefined : "Failed to reach Ollama after start" };
  } catch (e: any) {
    return { ok: false, error: e?.message || "Failed to start ollama serve" };
  }
}

/**
 * Stream generation tokens from Ollama and call the provided callbacks.
 * Mirrors Ollama's streaming JSON lines:
 * { response: "text", done: false } ... { done: true, total_duration, ... }
 */
export async function generateStream(opts: {
  model: string;
  prompt: string;
  system?: string;
  options?: Record<string, any>;
  signal?: AbortSignal;
  onToken: (chunk: string) => void;
  onDone: (final: any) => void;
}) {
  const body = JSON.stringify({
    model: opts.model,
    prompt: opts.prompt,
    system: opts.system,
    options: opts.options ?? {},
    stream: true
  });

  const res = await request(`${DEFAULT_URL}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: opts.signal
  });

  if (res.statusCode < 200 || res.statusCode >= 300) {
    const text = await res.body.text().catch(() => "");
    throw new Error(`Ollama generate failed (${res.statusCode}): ${text || "unknown error"}`);
  }

  let buffer = "";
  for await (const chunk of res.body) {
    buffer += chunk.toString("utf8");
    let idx: number;
    // lines are delimited by \n
    while ((idx = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      try {
        const data = JSON.parse(line);
        if (typeof data?.response === "string" && data.response.length) {
          opts.onToken(data.response);
        }
        if (data?.done) {
          opts.onDone(data);
        }
      } catch {
        // ignore malformed lines
      }
    }
  }
}
