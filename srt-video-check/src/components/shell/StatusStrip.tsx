import { useRouterState } from "@tanstack/react-router"
import { stageForPathname, type Stage } from "@/lib/routes"
import { useWorkspaceStore } from "@/stores/workspace-store"

const HINTS: Record<Stage, string> = {
  episodes:
    "Select an episode to clean OCR subtitles, connect screenplay lines, or inspect the timestamped screenplay.",
  subtitles:
    "↑/↓ navigate cues · Shift+Space play/pause · ⌘S save SRT · ⌘⌫ delete cue",
  align:
    "↑/↓ navigate cues · [ / ] shift linked line · Click any screenplay line to connect · ⌘S save alignment",
  script:
    "Click any timestamp pill to jump the video · Select a line to edit in 4-file lockstep",
}

export function StatusStrip() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const stage = stageForPathname(pathname)
  const message = useWorkspaceStore((s) => s.statusMessage)
  const right = useWorkspaceStore((s) => s.statusRight)

  return (
    <footer className="bg-background text-muted-foreground flex h-6 shrink-0 items-center gap-3 border-t px-2 text-[11px]">
      <span className="min-w-0 flex-1 truncate" role="status">
        {message || HINTS[stage]}
      </span>
      {right && <span className="shrink-0 tabular-nums">{right}</span>}
    </footer>
  )
}
