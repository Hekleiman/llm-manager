import { useState } from "react";
import { login, signup } from "../lib/auth";

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(null);
    try {
      if (mode === "login") {
        await login(email, password);
        setOk("Logged in!");
      } else {
        await signup(email, password);
        setOk("Account created & logged in!");
      }
    } catch (e: any) {
      setErr(e?.message ?? "Request failed");
    }
  }

  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="text-xl font-semibold">{mode === "login" ? "Sign in" : "Create account"}</h1>

      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="block text-sm">Email</span>
          <input
            type="email"
            required
            className="mt-1 w-full border rounded px-3 py-2"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>

        <label className="block">
          <span className="block text-sm">Password</span>
          <input
            type="password"
            required
            minLength={8}
            className="mt-1 w-full border rounded px-3 py-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>

        <button
          type="submit"
          className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
          aria-label={mode === "login" ? "Sign in" : "Sign up"}
        >
          {mode === "login" ? "Sign in" : "Sign up"}
        </button>
      </form>

      <div className="text-sm">
        {mode === "login" ? (
          <button className="underline" onClick={() => setMode("signup")}>
            Need an account? Sign up
          </button>
        ) : (
          <button className="underline" onClick={() => setMode("login")}>
            Have an account? Sign in
          </button>
        )}
      </div>

      {err && <div className="text-red-600 text-sm" role="alert">{err}</div>}
      {ok && <div className="text-green-700 text-sm">{ok}</div>}
    </div>
  );
}
