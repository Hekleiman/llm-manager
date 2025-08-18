import path from "node:path";
import fs from "node:fs";
import session from "express-session";
import connectSqlite3 from "connect-sqlite3";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcryptjs";
import type { Express, Request, Response, NextFunction } from "express";
import { prisma } from "./db.js";

const SQLiteStore = connectSqlite3(session);

export function initAuth(app: Express) {
  // Ensure .data directory exists for session DB
  const dataDir = path.resolve(process.cwd(), "server", ".data");
  fs.mkdirSync(dataDir, { recursive: true });

  const SESSION_SECRET = process.env.SESSION_SECRET || "dev_only_change_me";
  const SESSION_NAME = process.env.SESSION_NAME || "sid";
  const isProd = process.env.NODE_ENV === "production";

  app.set("trust proxy", 1);

  app.use(
    session({
      name: SESSION_NAME,
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      store: new SQLiteStore({
        dir: dataDir,
        db: "sessions.sqlite",
        concurrentDB: true
      }),
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        maxAge: 1000 * 60 * 60 * 24 * 7 // 7 days
      }
    })
  );

  passport.use(
    new LocalStrategy(
      { usernameField: "email", passwordField: "password", passReqToCallback: false },
      async (email, password, done) => {
        try {
          const user = await prisma.user.findUnique({ where: { email } });
          if (!user) return done(null, false, { message: "Invalid email or password" });
          const ok = await bcrypt.compare(password, user.hashedPassword);
          if (!ok) return done(null, false, { message: "Invalid email or password" });
          return done(null, { id: user.id, email: user.email });
        } catch (e) {
          return done(e as Error);
        }
      }
    )
  );

  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) return done(null, false);
      done(null, { id: user.id, email: user.email });
    } catch (e) {
      done(e as Error);
    }
  });

  app.use(passport.initialize());
  app.use(passport.session());
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated && req.isAuthenticated()) return next();
  return res.status(401).json({ error: "Unauthorized" });
}
