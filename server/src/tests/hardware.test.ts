import { describe, it, expect } from "vitest";
import request from "supertest";
import express from "express";
import { hardwareRouter } from "../routes/hardware.js";

describe("hardware", () => {
  const app = express();
  app.use("/api/hardware", hardwareRouter);

  it("returns hardware info", async () => {
    const res = await request(app).get("/api/hardware");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("cpu");
    expect(res.body).toHaveProperty("ramGB");
    expect(res.body).toHaveProperty("recommendedModels");
  });
});
