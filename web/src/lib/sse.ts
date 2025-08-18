import { API_BASE } from "./api";

export type StreamCallback = (ev: { type: string; text?: string }) => void;

export function streamGenerate(
  params: { prompt: string; action: string; model?: string },
  onEvent: StreamCallback
) {
  const url = new URL(`${API_BASE}/api/generate`);
  url.searchParams.set("prompt", params.prompt);
  url.searchParams.set("action", params.action);
  if (params.model) url.searchParams.set("model", params.model);

  const es = new EventSource(url.toString(), { withCredentials: true });
  es.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      onEvent(data);
    } catch {
      // ignore
    }
  };
  return () => es.close();
}
