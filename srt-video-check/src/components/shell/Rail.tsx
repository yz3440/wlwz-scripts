import {
  BookOpen01Icon,
  GridViewIcon,
  Link01Icon,
  SubtitleIcon,
} from "@hugeicons/core-free-icons"
import { Link, useRouterState } from "@tanstack/react-router"
import type { MouseEvent } from "react"
import { Icon } from "@/components/shell/Icon"
import { episodeForPathname, stageForPathname } from "@/lib/routes"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { cn } from "@/lib/utils"

const itemCls =
  "relative flex w-full flex-col items-center gap-0.5 border-l-2 py-2 pr-0.5 text-[10px] outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"

export function Rail() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const stage = stageForPathname(pathname)
  const openEp = useWorkspaceStore((s) => s.openEp)
  const ep = episodeForPathname(pathname) ?? openEp
  const epStr = String(ep)
  const dirtySubtitles = useWorkspaceStore((s) => s.dirtySubtitles)
  const dirtyAlignment = useWorkspaceStore((s) => s.dirtyAlignment)

  const toggleRoll = (event: MouseEvent) => {
    event.preventDefault()
    const { rollOpen, setRollOpen } = useWorkspaceStore.getState()
    setRollOpen(!rollOpen)
  }

  const cls = (active: boolean) =>
    cn(
      itemCls,
      active
        ? "border-foreground bg-foreground/10 text-foreground font-medium"
        : "text-muted-foreground hover:bg-muted hover:text-foreground border-transparent",
    )

  return (
    <nav
      aria-label="Studio stages"
      className="bg-background flex w-12 shrink-0 flex-col items-center border-r"
    >
      <Link
        to="/episodes"
        className={cls(stage === "episodes")}
        aria-current={stage === "episodes" ? "page" : undefined}
      >
        <Icon icon={GridViewIcon} className="size-3.5" />
        Episodes
      </Link>

      <Link
        to="/ep/$ep/subtitles"
        params={{ ep: epStr }}
        className={cls(stage === "subtitles")}
        aria-current={stage === "subtitles" ? "page" : undefined}
        onClick={stage === "subtitles" ? toggleRoll : undefined}
        title="Workflow A: Clean SRT & Raw OCR diff"
      >
        <Icon icon={SubtitleIcon} className="size-3.5" />
        Subtitles
        {dirtySubtitles && (
          <span
            aria-label="Unsaved subtitle edits"
            className="bg-warning absolute top-1.5 right-1.5 size-1.5 rounded-full"
          />
        )}
      </Link>

      <Link
        to="/ep/$ep/align"
        params={{ ep: epStr }}
        className={cls(stage === "align")}
        aria-current={stage === "align" ? "page" : undefined}
        onClick={stage === "align" ? toggleRoll : undefined}
        title="Workflow B: Connect SRT subtitles to Screenplay line IDs"
      >
        <Icon icon={Link01Icon} className="size-3.5" />
        Align
        {dirtyAlignment && (
          <span
            aria-label="Unsaved alignment edits"
            className="bg-warning absolute top-1.5 right-1.5 size-1.5 rounded-full"
          />
        )}
      </Link>

      <Link
        to="/ep/$ep/script"
        params={{ ep: epStr }}
        className={cls(stage === "script")}
        aria-current={stage === "script" ? "page" : undefined}
        onClick={stage === "script" ? toggleRoll : undefined}
        title="Connected Timestamped Screenplay & Lockstep Editor"
      >
        <Icon icon={BookOpen01Icon} className="size-3.5" />
        Script
      </Link>
    </nav>
  )
}
