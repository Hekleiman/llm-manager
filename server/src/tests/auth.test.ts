import { describe, it, expect } from "vitest";
import request from "supertest";
import express from "express";
import cors from "cors";
import { authRouter } from "../routes/auth.js";
import { initAuth } from "../lib/auth.js";

function makeApp() {
  const app = express();
  app.use(cors({ origin: "http://localhost:5173", credentials: true }));
  app.use(express.json());
  initAuth(app);
  app.use("/api/auth", authRouter);
  return app;
}

describe("auth", () => {
  const app = makeApp();
  const agent = request.agent(app);

  it("signup -> me -> logout -> unauthorized", async () => {
    const email = `u${Date.now()}@t.dev`;
    const password = "password123";

    const s = await agent.post("/api/auth/signup").send({ email, password });
    expect(s.status).toBe(200);
    expect(s.body).toHaveProperty("email", email);

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body).toHaveProperty("email", email);

    const lo = await agent.post("/api/auth/logout");
    expect(lo.status).toBe(204);

    const me2 = await agent.get("/api/auth/me");
    expect(me2.status).toBe(401);
  });
});
