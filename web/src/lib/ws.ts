import { API_BASE } from "./api";

export type WSMsg =
  | { type: "hello"; ts: number }
  | { type: "heartbeat"; ts: number }
  | { type: "health"; ollama: boolean; ts: number }
  | { type: "install:progress"; name: string; percent?: number; status: string; ts: number }
  | { type: "install:complete"; name: string; ok: boolean; ts: number }
  | { type: "uninstall:complete"; name: string; ok: boolean; ts: number };

export function connectWS(onMessage: (data: WSMsg) => void) {
  const url = new URL(API_BASE);
  const wsUrl = `${url.protocol === "https:" ? "wss" : "ws"}://${url.host}/ws`;
  const ws = new WebSocket(wsUrl);
  ws.onmessage = (ev) => {
    try {
      onMessage(JSON.parse(ev.data));
    } catch {
      // ignore
    }
  };
  return ws;
}
