import { Router } from "express";
import { prisma } from "../lib/db.js";
import models from "../../data/models.json" assert { type: "json" };
import { listInstalledViaApi, pullModelViaCli, deleteModelViaCli, ollamaHealth } from "../lib/ollama.js";
import { broadcast } from "../lib/ws.js";
import { requireAuth } from "../lib/auth.js";

export const modelsRouter = Router();

// Public (no auth): available list
modelsRouter.get("/available", (_req, res) => {
  res.json(models);
});

// Installed (auth optional): combine DB with Ollama
modelsRouter.get("/installed", async (_req, res) => {
  const installedNames = await listInstalledViaApi();
  const knownNames = new Set(models.map((m) => m.name));

  const upserts = await Promise.all([
    // Curated models
    ...models.map((m) =>
      prisma.model.upsert({
        where: { name: m.name },
        update: { installed: installedNames.includes(m.name) },
        create: {
          name: m.name,
          sizeMB: m.sizeMB,
          requirementsJSON: JSON.stringify(m.requirements ?? {}),
          installed: installedNames.includes(m.name)
        }
      })
    ),
    // Extra models that exist in Ollama but not in curated list
    ...installedNames
      .filter((n) => !knownNames.has(n))
      .map((n) =>
        prisma.model.upsert({
          where: { name: n },
          update: { installed: true },
          create: {
            name: n,
            sizeMB: 0,
            requirementsJSON: "{}",
            installed: true
          }
        })
      )
  ]);

  // Normalize output
  const result = upserts
    .map((m) => ({
      name: m.name,
      sizeMB: m.sizeMB,
      requirements:
        typeof m.requirementsJSON === "string" ? safeParse(m.requirementsJSON) : m.requirementsJSON,
      installed: m.installed
    }))
    .reduce((acc: any[], cur) => (acc.some((x) => x.name === cur.name) ? acc : acc.concat(cur)), []);

  res.json(result);
});

function safeParse(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

// Install model (auth required) → CLI + WS progress
modelsRouter.post("/install", requireAuth, async (req, res) => {
  const name = String(req.body?.name || "");
  if (!name) return res.status(400).json({ error: "name is required" });

  const h = await ollamaHealth();
  if (!h.ok) {
    return res.status(503).json({ error: "Ollama offline. Start Ollama and try again." });
  }

  res.status(202).json({ started: true, name });
  broadcast({ type: "install:progress", name, status: "starting", ts: Date.now() });

  pullModelViaCli(name, (p) => {
    broadcast({ type: "install:progress", name, status: p.status, percent: p.percent, ts: Date.now() });
  })
    .then(async () => {
      const curated = (models as any[]).find((m) => m.name === name);
      await prisma.model.upsert({
        where: { name },
        update: { installed: true, lastUsedAt: new Date(), requirementsJSON: JSON.stringify(curated?.requirements ?? {}) },
        create: { name, sizeMB: curated?.sizeMB ?? 0, requirementsJSON: JSON.stringify(curated?.requirements ?? {}), installed: true, lastUsedAt: new Date() }
      });
      broadcast({ type: "install:complete", name, ok: true, ts: Date.now() });
    })
    .catch((err) => {
      broadcast({ type: "install:complete", name, ok: false, ts: Date.now() });
      console.error("Install failed:", err.message);
    });
});


// Uninstall model (auth required)
modelsRouter.delete("/:name", requireAuth, async (req, res) => {
  const name = String(req.params.name || "");
  if (!name) return res.status(400).json({ error: "name is required" });

  try {
    await deleteModelViaCli(name);
    await prisma.model.updateMany({ where: { name }, data: { installed: false } });
    broadcast({ type: "uninstall:complete", name, ok: true, ts: Date.now() });
    res.status(204).end();
  } catch {
    broadcast({ type: "uninstall:complete", name, ok: false, ts: Number(new Date()) });
    return res.status(500).json({ error: "Failed to uninstall" });
  }
});

// Select current user's model (auth required)
modelsRouter.post("/select", requireAuth, async (req, res) => {
  const name = String(req.body?.name || "");
  if (!name) return res.status(400).json({ error: "name is required" });

  const curated = (models as any[]).find((m) => m.name === name);

  const dbModel = await prisma.model.upsert({
    where: { name },
    update: {},
    create: {
      name,
      sizeMB: curated?.sizeMB ?? 0,
      requirementsJSON: JSON.stringify(curated?.requirements ?? {}),
      installed: false
    }
  });

  const user = req.user as { id: string };
  await prisma.user.update({
    where: { id: user.id },
    data: { selectedModelId: dbModel.id }
  });

  res.json({ selected: name });
});
