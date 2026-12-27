import { create } from "zustand"
import type { EpisodeSummary } from "@/types/studio"
import { api } from "@/lib/api"

const LAST_EP_KEY = "wlwz-last-ep"

function readInitialEp(): number {
  try {
    const raw = localStorage.getItem(LAST_EP_KEY)
    const n = raw ? Number(raw) : NaN
    if (Number.isInteger(n) && n >= 1 && n <= 80) return n
  } catch {
    // ignore
  }
  return 4
}

interface WorkspaceState {
  episodes: EpisodeSummary[]
  episodesLoading: boolean
  episodesError: string | null
  openEp: number
  rollOpen: boolean
  inspectorOpen: boolean
  statusMessage: string
  statusRight: string
  dirtySubtitles: boolean
  dirtyAlignment: boolean
  setOpenEp: (ep: number) => void
  setRollOpen: (open: boolean) => void
  setInspectorOpen: (open: boolean) => void
  setStatus: (message: string, right?: string) => void
  setDirtySubtitles: (dirty: boolean) => void
  setDirtyAlignment: (dirty: boolean) => void
  refreshEpisodes: () => Promise<void>
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  episodes: [],
  episodesLoading: true,
  episodesError: null,
  openEp: readInitialEp(),
  rollOpen:
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 1024px)").matches
      : true,
  inspectorOpen:
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 1024px)").matches
      : true,
  statusMessage: "",
  statusRight: "",
  dirtySubtitles: false,
  dirtyAlignment: false,
  setOpenEp: (ep) => {
    try {
      localStorage.setItem(LAST_EP_KEY, String(ep))
    } catch {
      // ignore
    }
    set({ openEp: ep })
  },
  setRollOpen: (open) => set({ rollOpen: open }),
  setInspectorOpen: (open) => set({ inspectorOpen: open }),
  setStatus: (message, right) =>
    set((s) => ({
      statusMessage: message,
      statusRight: right !== undefined ? right : s.statusRight,
    })),
  setDirtySubtitles: (dirty) => set({ dirtySubtitles: dirty }),
  setDirtyAlignment: (dirty) => set({ dirtyAlignment: dirty }),
  refreshEpisodes: async () => {
    set({ episodesLoading: true, episodesError: null })
    try {
      const { episodes } = await api.listEpisodes()
      set({ episodes, episodesLoading: false })
    } catch (err) {
      set({
        episodesLoading: false,
        episodesError:
          err instanceof Error ? err.message : "Failed to load episodes",
      })
    }
  },
}))
