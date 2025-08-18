import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { createServer } from "http";

import { prisma } from "./lib/db.js";
import { attachWs } from "./lib/ws.js";
import { initAuth } from "./lib/auth.js";

import { healthRouter } from "./routes/health.js";
import { hardwareRouter } from "./routes/hardware.js";
import { modelsRouter } from "./routes/models.js";
import { generateRouter } from "./routes/generate.js";
import { authRouter } from "./routes/auth.js";
import { ollamaRouter } from "./routes/ollama.js";

const app = express();
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true
  })
);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(compression());
app.use(morgan("dev"));
app.use(express.json({ limit: "1mb" }));

initAuth(app);

const limiter = rateLimit({ windowMs: 60_000, max: 120 });
app.use(limiter);

// API routes
app.use("/api/auth", authRouter);
app.use("/api/health", healthRouter);
app.use("/api/hardware", hardwareRouter);
app.use("/api/models", modelsRouter);
app.use("/api/generate", generateRouter);
app.use("/api/ollama", ollamaRouter);

app.get("/", (_req, res) => res.json({ name: "llm-manager", ok: true }));

const PORT = Number(process.env.PORT || 4000);
const server = createServer(app);
attachWs(server);

server.listen(PORT, async () => {
  await prisma.$connect().catch(() => {});
  console.log(`Server listening on http://localhost:${PORT}`);
});
