import { useState, useRef, useEffect } from "react";
import MonacoEditor from "../components/MonacoEditor";
import { streamGenerate } from "../lib/sse";
import { me } from "../lib/auth";

const ACTIONS = ["explain", "debug", "comment", "optimize"] as const;

export default function Editor() {
  const [code, setCode] = useState("// Paste code here");
  const [selected, setSelected] = useState("");
  const [output, setOutput] = useState("");
  const [model, setModel] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    me().then((u) => setModel(u.selectedModel)).catch(() => setModel(null));
  }, []);

  function run(action: string) {
    setOutput("");
    const prompt = selected || code;
    stopRef.current = streamGenerate(
      { prompt, action, model: model || undefined },
      (ev) => {
        if (ev.type === "token" && ev.text) setOutput((s) => s + ev.text);
        if (ev.type === "done") stopRef.current?.();
      }
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 items-center flex-wrap">
        {ACTIONS.map((a) => (
          <button
            key={a}
            onClick={() => run(a)}
            className="px-3 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
            aria-label={`Run ${a} on current code`}
          >
            {a[0].toUpperCase() + a.slice(1)}
          </button>
        ))}
        <button
          onClick={() => stopRef.current?.()}
          className="px-3 py-2 rounded bg-gray-200 hover:bg-gray-300"
          aria-label="Stop streaming"
        >
          Stop
        </button>

        <span className="ml-auto text-sm text-gray-600">
          Active model: <strong>{model ?? "default (codellama:7b)"}</strong>
        </span>
      </div>

      <MonacoEditor value={code} language="typescript" onChange={setCode} onSelectText={setSelected} />

      <section>
        <h2 className="text-lg font-semibold">Response</h2>
        <pre className="bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-700 p-3 rounded overflow-x-auto text-sm min-h-[120px] whitespace-pre-wrap">
          {output}
        </pre>
      </section>
    </div>
  );
}
