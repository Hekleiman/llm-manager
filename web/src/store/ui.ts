import { create } from "zustand";

interface UIState {
  theme: "light" | "dark";
  setTheme: (t: UIState["theme"]) => void;
}

export const useUI = create<UIState>((set) => ({
  theme: "light",
  setTheme: (t) => set({ theme: t })
}));
