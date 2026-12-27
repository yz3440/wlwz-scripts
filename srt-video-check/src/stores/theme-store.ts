import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

export type Theme = "system" | "light" | "dark"

const STORAGE_KEY = "wlwz-theme"

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
  cycleTheme: () => void
}

const CYCLE: Record<Theme, Theme> = {
  system: "light",
  light: "dark",
  dark: "system",
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: "system",
      setTheme: (theme) => set({ theme }),
      cycleTheme: () => set((s) => ({ theme: CYCLE[s.theme] })),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => window.localStorage),
    },
  ),
)

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false
}

function apply(theme: Theme): void {
  const dark = theme === "dark" || (theme === "system" && systemPrefersDark())
  document.documentElement.classList.toggle("dark", dark)
}

export function initTheme(): void {
  apply(useThemeStore.getState().theme)
  useThemeStore.subscribe((s) => apply(s.theme))
  if (typeof window.matchMedia === "function") {
    window
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", () => {
        if (useThemeStore.getState().theme === "system") apply("system")
      })
  }
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) void useThemeStore.persist.rehydrate()
  })
}
