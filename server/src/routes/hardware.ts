import { Router } from "express";
import si from "systeminformation";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import models from "../../data/models.json" assert { type: "json" };

const pexec = promisify(execFile);
export const hardwareRouter = Router();

function parseVramString(s?: string | null): number | null {
  if (!s) return null;
  const mGB = s.match(/([\d.]+)\s*GB/i);
  if (mGB) return Math.round(parseFloat(mGB[1]) * 10) / 10;
  const mMB = s.match(/([\d.]+)\s*MB/i);
  if (mMB) return Math.round((parseFloat(mMB[1]) / 1024) * 10) / 10;
  return null;
}

function fitsModel(m: any, ramGB: number, gpuVramGB: number | null) {
  const req = m.requirements ?? {};
  const ramOk = typeof req.ramGB === "number" ? ramGB >= req.ramGB : true;
  const vramOk =
    typeof req.gpuVramGB === "number"
      ? gpuVramGB !== null && gpuVramGB >= req.gpuVramGB
      : true;
  return ramOk && vramOk;
}

function recommend(ramGB: number, gpuVramGB: number | null) {
  const ok = (models as any[]).filter((m) => fitsModel(m, ramGB, gpuVramGB));
  if (ok.length > 0) return ok.map((m) => m.name);
  return (models as any[])
    .sort((a, b) => a.sizeMB - b.sizeMB)
    .slice(0, 2)
    .map((m) => m.name);
}

hardwareRouter.get("/", async (_req, res) => {
  const [cpu, mem, osInfo, graphics] = await Promise.all([
    si.cpu(),
    si.mem(),
    si.osInfo(),
    si.graphics().catch(() => ({ controllers: [] as any[] }))
  ]);

  // RAM (prefer sysctl on macOS for precision)
  let macMemBytes: number | undefined;
  if (os.platform() === "darwin") {
    try {
      const { stdout } = await pexec("sysctl", ["-n", "hw.memsize"]);
      macMemBytes = Number(stdout.trim());
    } catch {
      // ignore
    }
  }
  const ramGB = Math.round(((macMemBytes ?? mem.total) / 1024 / 1024 / 1024) * 10) / 10;

  // GPU/controller info
  const gpuCtrl = (graphics as any)?.controllers?.[0] ?? {};
  const gpuName: string = gpuCtrl?.model ?? "Unknown";
  let gpuVramGB: number | null = null;
  let vramSource: "reported" | "estimated" | "unknown" = "unknown";
  let gpuUnifiedMemory = false;
  let vramNote: string | undefined;

  // First try systeminformation for VRAM
  if (typeof gpuCtrl?.vram === "number" && gpuCtrl.vram > 0) {
    gpuVramGB = Math.round((gpuCtrl.vram / 1024) * 10) / 10;
    vramSource = "reported";
  }

  // Apple Silicon unified memory handling
  const isAppleSilicon =
    os.platform() === "darwin" &&
    (/Apple/i.test(gpuName) || /Apple/.test(cpu.manufacturer) || /M\d/i.test(cpu.brand));

  if (isAppleSilicon) {
    gpuUnifiedMemory = true;
    // Try system_profiler for VRAM
    if (gpuVramGB == null) {
      try {
        const { stdout } = await pexec("system_profiler", ["SPDisplaysDataType", "-json"]);
        const info = JSON.parse(stdout);
        const displays = info?.SPDisplaysDataType ?? [];
        const first = Array.isArray(displays) ? displays[0] : null;
        const spVram =
          first?.spdisplays_vram ?? first?.spdisplays_vram_shared ?? first?.spdisplays_vram_dynamic;
        const parsed = parseVramString(spVram);
        if (parsed != null) {
          gpuVramGB = parsed;
          vramSource = "reported";
        }
      } catch {
        // ignore and estimate below
      }
    }

    // If still unknown, estimate conservatively from RAM
    if (gpuVramGB == null) {
      // Heuristic: up to ~50% of RAM available to GPU, clamped
      const est = Math.min(ramGB - 2, Math.max(2, Math.round(ramGB * 0.5)));
      gpuVramGB = est > 0 ? est : null;
      if (gpuVramGB != null) {
        vramSource = "estimated";
        vramNote =
          "Apple Silicon uses unified memory. VRAM is dynamic; this is a conservative estimate (~50% of RAM, minus OS reserve).";
      }
    }
  }

  const recs = recommend(ramGB, gpuVramGB);

  const warnings: string[] = [];
  if (ramGB < 16) warnings.push("Low RAM: models may run slowly or fail.");
  if ((graphics as any)?.controllers?.length === 0) {
    warnings.push("No discrete GPU detected: CPU fallback will be slower.");
  }
  if (gpuUnifiedMemory && vramSource === "estimated") {
    warnings.push("Unified memory detected; using estimated VRAM for recommendations.");
  } else if (!gpuUnifiedMemory && gpuVramGB == null) {
    warnings.push("GPU VRAM unknown; performance may vary.");
  }

  res.json({
    cpu: `${cpu.manufacturer} ${cpu.brand} (${cpu.physicalCores}c/${cpu.cores}t)`,
    ramGB,
    gpu: gpuName,
    gpuVramGB,
    gpuUnifiedMemory,
    vramSource,
    vramNote,
    os: `${osInfo.platform} ${osInfo.distro} ${osInfo.release}`,
    recommendedModels: recs,
    warnings
  });
});
