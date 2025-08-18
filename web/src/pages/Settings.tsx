import { useUI } from "../store/ui";

export default function Settings() {
  const theme = useUI((s) => s.theme);
  const setTheme = useUI((s) => s.setTheme);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Settings</h1>
      <label className="flex items-center gap-2">
        <span>Theme</span>
        <select value={theme} onChange={(e) => setTheme(e.target.value as any)} className="border rounded px-2 py-1">
          <option value="light">Light</option>
          <option value="dark">Dark (scaffold)</option>
        </select>
      </label>
    </div>
  );
}
