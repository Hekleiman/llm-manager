import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { ollamaHealth } from "./ollama.js";

export type WSMessage =
  | { type: "hello"; ts: number }
  | { type: "heartbeat"; ts: number }
  | { type: "health"; ollama: boolean; ts: number }
  | { type: "install:progress"; name: string; percent?: number; status: string; ts: number }
  | { type: "install:complete"; name: string; ok: boolean; ts: number }
  | { type: "uninstall:complete"; name: string; ok: boolean; ts: number };

let wss: WebSocketServer | null = null;

export function attachWs(server: Server) {
  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (socket: WebSocket) => {
    socket.send(JSON.stringify({ type: "hello", ts: Date.now() } satisfies WSMessage));
  });

  const beat = setInterval(() => {
    broadcast({ type: "heartbeat", ts: Date.now() });
  }, 5000);

  const healthPing = setInterval(async () => {
    const h = await ollamaHealth().catch(() => ({ ok: false }));
    broadcast({ type: "health", ollama: !!h.ok, ts: Date.now() });
  }, 10000);

  wss.on("close", () => {
    clearInterval(beat);
    clearInterval(healthPing);
  });

  return wss;
}

export function broadcast(msg: WSMessage) {
  if (!wss) return;
  const s = JSON.stringify(msg);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(s);
  }
}
