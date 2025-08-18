import { Router } from "express";
import { dbHealth } from "../lib/db.js";
import { ollamaHealth } from "../lib/ollama.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  const [db, ollama] = await Promise.all([dbHealth(), ollamaHealth()]);
  res.json({
    ok: db.ok,
    db,
    ollama,
    timestamp: new Date().toISOString()
  });
});
