import { describe, it, expect } from "vitest";
import request from "supertest";
import express from "express";
import { healthRouter } from "../routes/health.js";

describe("health", () => {
  const app = express();
  app.use("/api/health", healthRouter);

  it("returns health info", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("db");
    expect(res.body).toHaveProperty("ollama");
  });
});
