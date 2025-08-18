import { Router } from "express";
import { requireAuth } from "../lib/auth.js";
import { generateStream, ollamaHealth } from "../lib/ollama.js";

export const generateRouter = Router();

/**
 * POST /api/generate (SSE)
 * body: { model: string, prompt: string, selection?: string, system?: string, options?: {} }
 */
generateRouter.post("/", requireAuth, async (req, res) => {
  const model = String(req.body?.model || "");
  const prompt = String(req.body?.prompt || "");
  const selection = typeof req.body?.selection === "string" ? req.body.selection : "";
  const system = typeof req.body?.system === "string" ? req.body.system : undefined;
  const options = (req.body?.options && typeof req.body.options === "object") ? req.body.options : undefined;

  if (!model || !prompt) {
    return res.status(400).json({ error: "model and prompt are required" });
  }

  const health = await ollamaHealth();
  if (!health.ok) {
    return res.status(503).json({ error: "Ollama offline. Start Ollama and try again." });
  }

  // Compose final prompt (include selected text context if provided)
  const finalPrompt = selection
    ? `Context:\n${selection}\n\nInstruction:\n${prompt}`
    : prompt;

  // Set up SSE
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  let ended = false;
  const abort = new AbortController();

  req.on("close", () => {
    ended = true;
    abort.abort();
  });

  const send = (obj: any) => {
    if (ended) return;
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };

  try {
    await generateStream({
      model,
      prompt: finalPrompt,
      system,
      options,
      signal: abort.signal,
      onToken: (token) => send({ token }),
      onDone: (meta) => {
        send({ done: true, meta });
        if (!ended) res.end();
      }
    });
  } catch (e: any) {
    if (!ended) {
      send({ error: e?.message || "generation failed" });
      res.end();
    }
  }
});
