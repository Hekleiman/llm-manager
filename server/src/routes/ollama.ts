import { Router } from "express";
import { ollamaHealth, hasOllamaBinary, startOllamaServe, DEFAULT_URL, OLLAMA_BIN } from "../lib/ollama.js";
import { requireAuth } from "../lib/auth.js";

export const ollamaRouter = Router();

ollamaRouter.get("/status", async (_req, res) => {
  const [health, bin] = await Promise.all([ollamaHealth(), hasOllamaBinary()]);
  res.json({
    url: DEFAULT_URL,
    hasBinary: bin,
    running: !!health.ok,
    status: health.status ?? null
  });
});

// Auth protect starting the server
ollamaRouter.post("/start", requireAuth, async (_req, res) => {
  const result = await startOllamaServe();
  if (!result.ok) return res.status(500).json({ error: result.error || "Failed to start Ollama", bin: OLLAMA_BIN });
  res.status(202).json({ started: true, pid: result.pid });
});
