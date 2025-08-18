import { create } from "zustand";

type Theme = "light" | "dark" | "system";

type State = {
  theme: Theme;
  resolved: "light" | "dark";
  setTheme: (t: Theme) => void;
  toggle: () => void; // cycles: light → dark → system → light…
  init: () => void;
};

const STORAGE_KEY = "ui.theme";

function detectSystem(): "light" | "dark" {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function apply(theme: Theme) {
  const resolved = theme === "system" ? detectSystem() : theme;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");

  // update meta theme-color for PWA chrome
  const meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (meta) meta.content = resolved === "dark" ? "#111827" /* gray-900 */ : "#ffffff";
  return resolved;
}

export const useTheme = create<State>((set, get) => ({
  theme: "system",
  resolved: "light",
  setTheme: (t) => {
    localStorage.setItem(STORAGE_KEY, t);
    const resolved = apply(t);
    set({ theme: t, resolved });
  },
  toggle: () => {
    const order: Theme[] = ["light", "dark", "system"];
    const i = order.indexOf(get().theme);
    const next = order[(i + 1) % order.length];
    get().setTheme(next);
  },
  init: () => {
    const stored = (localStorage.getItem(STORAGE_KEY) as Theme | null) ?? "system";
    const resolved = apply(stored);
    set({ theme: stored, resolved });

    // react to system changes if in system mode
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (get().theme === "system") {
        const r = apply("system");
        set({ resolved: r });
      }
    };
    mq.addEventListener?.("change", handler);
  }
}));
