import { Router } from "express";
import passport from "passport";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/db.js";

export const authRouter = Router();

authRouter.post("/signup", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password || String(password).length < 8) {
    return res.status(400).json({ error: "Email and 8+ char password required" });
  }
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: "Email already exists" });

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const user = await prisma.user.create({ data: { email, hashedPassword } });
    req.login({ id: user.id, email: user.email }, (err) => {
      if (err) return res.status(500).json({ error: "Login failed after signup" });
      return res.json({ id: user.id, email: user.email, selectedModel: null });
    });
  } catch {
    return res.status(500).json({ error: "Failed to create user" });
  }
});

authRouter.post("/login", passport.authenticate("local"), (req, res) => {
  const user = req.user as { id: string; email: string };
  res.json({ id: user.id, email: user.email });
});

authRouter.post("/logout", (req, res) => {
  req.logout((err) => {
    if (err) return res.status(500).json({ error: "Logout failed" });
    req.session.destroy(() => res.status(204).end());
  });
});

authRouter.get("/me", async (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    const u = await prisma.user.findUnique({
      where: { id: (req.user as any).id },
      include: { selectedModel: true }
    });
    return res.json({
      id: u!.id,
      email: u!.email,
      selectedModel: u?.selectedModel?.name ?? null
    });
  }
  return res.status(401).json({ error: "Unauthorized" });
});
