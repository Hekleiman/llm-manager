import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAvailableModels,
  getInstalledModels,
  installModel,
  uninstallModel,
  selectModel,
  getHardware,
  startOllama,
  getOllamaStatus
} from "../lib/api";
import { connectWS, WSMsg } from "../lib/ws";
import { me } from "../lib/auth";

type Hardware = {
  ramGB: number;
  gpuVramGB: number | null;
  gpuUnifiedMemory?: boolean;
  vramSource?: "reported" | "estimated" | "unknown";
  vramNote?: string;
};

type ModelRow = {
  name: string;
  sizeMB: number;
  requirements?: { ramGB?: number; gpuVramGB?: number; notes?: string };
  installed?: boolean;
};

function assessFit(m: ModelRow, hw: Hardware | undefined) {
  const req = m.requirements || {};
  const ramOK =
    typeof req.ramGB === "number" && typeof hw?.ramGB === "number" ? hw!.ramGB >= req.ramGB : true;
  const vramReq = typeof req.gpuVramGB === "number" ? req.gpuVramGB : undefined;
  const vramOK =
    vramReq === undefined
      ? true
      : typeof hw?.gpuVramGB === "number" && hw!.gpuVramGB >= vramReq;

  const issues: string[] = [];
  if (!ramOK && typeof hw?.ramGB === "number") {
    issues.push(`Needs RAM ≥ ${req.ramGB} GB (you have ${hw.ramGB} GB)`);
  }
  if (vramReq !== undefined) {
    if (hw?.gpuVramGB == null) issues.push(`Needs VRAM ≥ ${vramReq} GB (GPU unknown)`);
    else if (!vramOK) issues.push(`Needs VRAM ≥ ${vramReq} GB (you have ${hw.gpuVramGB} GB)`);
  }

  return { ok: ramOK && vramOK, issues };
}

export default function Models() {
  const qc = useQueryClient();

  const { data: available } = useQuery({
    queryKey: ["models-available"],
    queryFn: getAvailableModels
  });

  const { data: installed, refetch } = useQuery({
    queryKey: ["models-installed"],
    queryFn: getInstalledModels,
    refetchInterval: 5000
  });

  const hw = useQuery<Hardware>({
    queryKey: ["hardware"],
    queryFn: getHardware,
    staleTime: 60_000
  });

  const [progress, setProgress] = useState<Record<string, number>>({});
  const [statusText, setStatusText] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [ollamaRunning, setOllamaRunning] = useState<boolean | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    me().then((u) => setSelected(u.selectedModel ?? null)).catch(() => setSelected(null));
  }, []);

  useEffect(() => {
    // initial status fetch (in case WS hasn't updated yet)
    getOllamaStatus().then((s) => setOllamaRunning(s.running)).catch(() => setOllamaRunning(null));

    const ws = connectWS((m: WSMsg) => {
      if (m.type === "install:progress") {
        setProgress((p) => ({ ...p, [m.name]: m.percent ?? p[m.name] ?? 0 }));
        setStatusText((s) => ({ ...s, [m.name]: m.status }));
      } else if (m.type === "install:complete" || m.type === "uninstall:complete") {
        refetch();
        setTimeout(() => {
          setProgress((p) => {
            const { [m.name]: _, ...rest } = p;
            return rest;
          });
          setStatusText((s) => {
            const { [m.name]: _, ...rest } = s;
            return rest;
          });
        }, 2000);
      } else if (m.type === "health") {
        setOllamaRunning(m.ollama);
      }
    });
    return () => ws.close();
  }, [refetch]);

  const table: ModelRow[] = useMemo(() => {
    const rows: ModelRow[] = (installed ?? []).map((m: any) => ({
      name: m.name,
      sizeMB: m.sizeMB,
      requirements: m.requirements,
      installed: m.installed
    }));
    (available ?? []).forEach((m: any) => {
      if (!rows.some((r) => r.name === m.name)) rows.push({ ...m, installed: false });
    });
    rows.sort((a, b) => Number(b.installed) - Number(a.installed) || a.name.localeCompare(b.name));
    return rows;
  }, [available, installed]);

  async function onInstall(name: string) {
    await installModel(name);
    qc.invalidateQueries({ queryKey: ["models-installed"] });
  }
  async function onUninstall(name: string) {
    await uninstallModel(name);
    qc.invalidateQueries({ queryKey: ["models-installed"] });
  }
  async function onSelect(name: string) {
    await selectModel(name);
    setSelected(name);
  }

  async function startNow() {
    try {
      setStarting(true);
      await startOllama();
      // allow serve to boot and health WS to update
      setTimeout(
        () =>
          getOllamaStatus()
            .then((s) => setOllamaRunning(s.running))
            .finally(() => setStarting(false)),
        1200
      );
    } catch {
      setStarting(false);
      alert("Failed to start Ollama. Ensure it’s installed and on PATH (or set OLLAMA_BIN in server/.env).");
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Models</h1>

      {ollamaRunning === false && (
        <div className="p-3 rounded border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 text-amber-800 dark:text-amber-200">
          Ollama appears offline. You need Ollama running to install and use models.
          <button
            onClick={startNow}
            disabled={starting}
            className="ml-3 px-3 py-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {starting ? "Starting…" : "Start Ollama"}
          </button>
        </div>
      )}

      <div className="text-sm text-gray-600 dark:text-gray-300">
        Manage installations via Ollama; progress appears in real time.
        {hw.data && (
          <span className="ml-2" title={hw.data.vramNote || undefined}>
            (Your system: RAM {hw.data.ramGB} GB
            {hw.data.gpuVramGB != null
              ? ` · ${hw.data.gpuUnifiedMemory
                  ? hw.data.vramSource === "estimated"
                    ? "Unified memory (est. VRAM)"
                    : "Unified memory (VRAM)"
                  : "VRAM"} ${hw.data.gpuVramGB} GB`
              : ""}
            )
          </span>
        )}
      </div>

      {hw.data?.gpuUnifiedMemory && hw.data?.vramSource === "estimated" && (
        <div className="text-xs text-gray-500 dark:text-gray-400" role="note">
          Using estimated VRAM from unified memory; recommendations are conservative.
        </div>
      )}

      <ul className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">
        {table.map((m) => {
          const pct = progress[m.name];
          const st = statusText[m.name];
          const fit = assessFit(m, hw.data);
          const warnText = !fit.ok && fit.issues.length ? fit.issues.join("; ") : "";

          return (
            <li key={m.name} className="p-3">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-medium flex items-center gap-2">
                    {m.name}
                    {selected === m.name && (
                      <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                        Selected
                      </span>
                    )}
                    {m.installed && (
                      <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                        Installed
                      </span>
                    )}
                    {!fit.ok && (
                      <span
                        className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                        title={warnText}
                      >
                        May be heavy
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-300">
                    Size: {Math.round(m.sizeMB / 1024)} GB · RAM ≥ {m.requirements?.ramGB ?? "?"} GB · VRAM ≥{" "}
                    {m.requirements?.gpuVramGB ?? "?"} GB
                  </div>
                  {m.requirements?.notes && (
                    <div className="text-xs text-gray-500 dark:text-gray-400">{m.requirements.notes}</div>
                  )}
                  {!fit.ok && warnText && (
                    <div className="text-xs text-amber-700 dark:text-amber-300 mt-1" role="note">
                      {warnText}
                    </div>
                  )}
                  {pct !== undefined && (
                    <div className="mt-2">
                      <div className="h-2 rounded bg-gray-200 dark:bg-gray-700 overflow-hidden">
                        <div className="h-2 bg-indigo-600 dark:bg-indigo-400" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-300 mt-1">
                        {st ?? "installing…"}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {m.installed ? (
                    <>
                      <button
                        onClick={() => onSelect(m.name)}
                        className="px-3 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        Use
                      </button>
                      <button
                        onClick={() => onUninstall(m.name)}
                        className="px-3 py-2 rounded bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600"
                      >
                        Uninstall
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => onInstall(m.name)}
                      className="px-3 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
                      title={!fit.ok ? warnText || "This model may be heavy for your hardware" : "Install model"}
                    >
                      Install
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
