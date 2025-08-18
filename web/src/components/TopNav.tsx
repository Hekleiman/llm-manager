import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { me, logout } from "../lib/auth";
import { connectWS, WSMsg } from "../lib/ws";
import { useTheme } from "../state/theme";
import { getOllamaStatus, startOllama } from "../lib/api";

export default function TopNav() {
  const link =
    "px-3 py-2 rounded text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 data-[active=true]:bg-gray-200 dark:data-[active=true]:bg-gray-700";

  const [user, setUser] = useState<{ email: string } | null>(null);
  const [ollamaOk, setOllamaOk] = useState<boolean | null>(null);
  const [starting, setStarting] = useState(false);

  const navigate = useNavigate();

  // Theme store
  const theme = useTheme((s) => s.theme);
  const resolved = useTheme((s) => s.resolved);
  const toggleTheme = useTheme((s) => s.toggle);

  useEffect(() => {
    // who am I?
    me().then((u) => setUser(u)).catch(() => setUser(null));

    // initial Ollama status
    getOllamaStatus().then((s) => setOllamaOk(s.running)).catch(() => setOllamaOk(null));

    // WS health + other events
    const ws = connectWS((m: WSMsg) => {
      if (m.type === "health") setOllamaOk(m.ollama);
    });

    // ⌘/Ctrl + J to toggle theme
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleTheme();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      ws.close();
      window.removeEventListener("keydown", onKey);
    };
  }, [toggleTheme]);

  async function onLogout() {
    await logout();
    setUser(null);
    navigate("/auth");
  }

  async function onStartOllama() {
    try {
      setStarting(true);
      await startOllama();
      // give it a moment to come up; WS will also update soon after
      setTimeout(() => {
        getOllamaStatus().then((s) => setOllamaOk(s.running)).finally(() => setStarting(false));
      }, 1200);
    } catch {
      setStarting(false);
      alert(
        "Failed to start Ollama. Ensure it’s installed and on PATH or set OLLAMA_BIN in server/.env (e.g., /opt/homebrew/bin/ollama)."
      );
    }
  }

  return (
    <header className="border-b bg-white dark:bg-gray-900 dark:border-gray-800">
      <nav className="container mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="font-semibold">LLM Manager</div>
          <div
            className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-300"
            title="Ollama health"
          >
            <span
              aria-label={
                ollamaOk === null ? "Unknown" : ollamaOk ? "Ollama OK" : "Ollama offline"
              }
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                ollamaOk === null ? "bg-gray-300" : ollamaOk ? "bg-green-500" : "bg-red-500"
              }`}
            />
            <span className="hidden sm:inline">
              {ollamaOk === null ? "checking…" : ollamaOk ? "Ollama OK" : "Ollama offline"}
            </span>
          </div>
        </div>

        <div className="flex gap-2 items-center">
          <NavLink to="/" className={() => link} data-active={undefined}>
            Home
          </NavLink>
          <NavLink to="/editor" className={() => link} data-active={undefined}>
            Editor
          </NavLink>
          <NavLink to="/models" className={() => link} data-active={undefined}>
            Models
          </NavLink>
          <NavLink to="/settings" className={() => link} data-active={undefined}>
            Settings
          </NavLink>

          <span className="mx-2 text-gray-300 dark:text-gray-700">|</span>

          {/* Start Ollama if offline */}
          {ollamaOk === false && (
            <button
              onClick={onStartOllama}
              disabled={starting}
              className="px-3 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
              title="Start local Ollama server"
            >
              {starting ? "Starting…" : "Start Ollama"}
            </button>
          )}

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label={`Toggle theme (current: ${resolved})`}
            title={`Theme: ${resolved} (click to cycle light/dark/system • ⌘/Ctrl+J)`}
          >
            {resolved === "dark" ? (
              <svg width="18" height="18" viewBox="0 0 24 24" className="fill-current">
                <path d="M21.64 13A9 9 0 1111 2.36 7 7 0 0021.64 13z" />
              </svg>
            ) : resolved === "light" ? (
              <svg width="18" height="18" viewBox="0 0 24 24" className="fill-current">
                <path d="M6.76 4.84l-1.8-1.79-1.42 1.41 1.79 1.8 1.43-1.42zM1 13h3v-2H1v2zm10 10h2v-3h-2v3zm9-10v2h3v-2h-3zM17.24 4.84l1.41 1.42 1.8-1.8-1.41-1.41-1.8 1.79zM12 6a6 6 0 100 12 6 6 0 000-12zm7 13.24l1.8 1.79 1.41-1.41-1.79-1.8-1.42 1.42zM4.84 17.24l-1.79 1.8 1.41 1.41 1.8-1.79-1.42-1.42z" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" className="fill-current">
                <path d="M12 3a9 9 0 100 18 9 9 0 000-18zm0 2a7 7 0 110 14A7 7 0 0112 5z" />
              </svg>
            )}
          </button>

          <span className="mx-1" />

          {user ? (
            <>
              <span className="text-sm text-gray-600 dark:text-gray-300" aria-label="Signed in email">
                {user.email}
              </span>
              <button
                onClick={onLogout}
                className="px-3 py-2 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
              >
                Logout
              </button>
            </>
          ) : (
            <NavLink to="/auth" className={() => link} data-active={undefined}>
              Sign in
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}
