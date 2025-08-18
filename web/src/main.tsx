import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import router from "./router";
import "./index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTheme } from "./state/theme";

// Initialize theme ASAP
if (typeof window !== "undefined") {
  // mirror the logic used in the store (quick no-store init to avoid flash)
  const key = "ui.theme";
  const stored = (localStorage.getItem(key) as "light" | "dark" | "system" | null) ?? "system";
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = stored === "system" ? (prefersDark ? "dark" : "light") : stored;
  document.documentElement.classList.toggle("dark", resolved === "dark");
  const meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (meta) meta.content = resolved === "dark" ? "#111827" : "#ffffff";
}

const qc = new QueryClient();

function Boot() {
  // wire store listeners after first render
  React.useEffect(() => useTheme.getState().init(), []);
  return <RouterProvider router={router} />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <Boot />
    </QueryClientProvider>
  </React.StrictMode>
);
