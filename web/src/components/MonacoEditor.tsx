import Editor, { OnChange } from "@monaco-editor/react";
import React from "react";
import { useTheme } from "../state/theme";

type Props = {
  value: string;
  language?: string;
  onChange?: (v: string) => void;
  onSelectText?: (sel: string) => void;
};

export default function MonacoEditor({ value, language = "typescript", onChange, onSelectText }: Props) {
  const resolved = useTheme((s) => s.resolved);

  const handleChange: OnChange = (v) => {
    onChange?.(v || "");
  };

  return (
    <div className="border rounded overflow-hidden bg-white dark:bg-gray-950">
      <Editor
        height="40vh"
        language={language}
        value={value}
        onChange={handleChange}
        theme={resolved === "dark" ? "vs-dark" : "light"}
        options={{
          fontSize: 14,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: "on"
        }}
        onMount={(editor) => {
          editor.onDidChangeCursorSelection(() => {
            const sel = editor.getModel()?.getValueInRange(editor.getSelection()!);
            if (sel && onSelectText) onSelectText(sel);
          });
        }}
      />
    </div>
  );
}
