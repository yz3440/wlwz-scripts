import {
  ComputerIcon,
  Moon02Icon,
  Sun01Icon,
} from "@hugeicons/core-free-icons"
import { Link, useNavigate, useRouterState } from "@tanstack/react-router"
import { Icon } from "@/components/shell/Icon"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { episodeForPathname, stageForPathname } from "@/lib/routes"
import { useThemeStore } from "@/stores/theme-store"
import { useWorkspaceStore } from "@/stores/workspace-store"

const THEME_ICONS = {
  system: ComputerIcon,
  light: Sun01Icon,
  dark: Moon02Icon,
} as const

const STAGE_LABELS = {
  episodes: "Episodes",
  subtitles: "Subtitles",
  align: "Align",
  script: "Script",
} as const

export function GlobalBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isLoading = useRouterState({ select: (s) => s.status === "pending" })
  const navigate = useNavigate()
  const stage = stageForPathname(pathname)
  const routeEp = episodeForPathname(pathname)
  const episodes = useWorkspaceStore((s) => s.episodes)
  const openEp = useWorkspaceStore((s) => s.openEp)
  const setOpenEp = useWorkspaceStore((s) => s.setOpenEp)
  const activeEpNum = routeEp ?? openEp
  const activeEpisode = episodes.find((e) => e.episode_number === activeEpNum)

  const handleEpisodeChange = (nextEp: number) => {
    setOpenEp(nextEp)
    const epStr = String(nextEp)
    if (stage === "align") {
      void navigate({ to: "/ep/$ep/align", params: { ep: epStr } })
    } else if (stage === "script") {
      void navigate({ to: "/ep/$ep/script", params: { ep: epStr } })
    } else {
      void navigate({ to: "/ep/$ep/subtitles", params: { ep: epStr } })
    }
  }

  return (
    <header className="bg-background sticky top-0 z-30 flex h-8 shrink-0 items-center gap-2.5 border-b pr-1.5 pl-2.5">
      <Link
        to="/episodes"
        className="flex h-full shrink-0 items-center gap-1.5 text-xs font-semibold tracking-tight outline-none focus-visible:underline"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden
          className="shrink-0"
        >
          <rect
            x="1"
            y="1"
            width="14"
            height="14"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <line
            x1="1"
            y1="10.5"
            x2="15"
            y2="10.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <line
            x1="6"
            y1="1"
            x2="6"
            y2="10.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <rect x="3" y="12.2" width="10" height="1.3" fill="currentColor" />
        </svg>
        <span className="hidden sm:inline">武林外传 Studio</span>
      </Link>

      <div className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-[11px]">
        <span aria-hidden className="text-border select-none">
          /
        </span>
        <span className="text-foreground font-medium">
          {STAGE_LABELS[stage]}
        </span>
        {stage !== "episodes" && activeEpisode && (
          <>
            <span
              aria-hidden
              className="text-border hidden select-none md:inline"
            >
              /
            </span>
            <span
              className="hidden truncate md:inline"
              title={activeEpisode.title}
            >
              {activeEpisode.title || `Episode ${activeEpisode.episode_number}`}
            </span>
          </>
        )}
        {isLoading && (
          <span
            aria-label="Navigating"
            className="bg-chart-2 ml-1 inline-block size-1.5 animate-pulse"
          />
        )}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {episodes.length > 0 && (
          <label className="flex items-center gap-1">
            <span className="sr-only">Active episode</span>
            <select
              aria-label="Select episode"
              value={activeEpNum}
              onChange={(e) => handleEpisodeChange(Number(e.target.value))}
              className="bg-background border-control hover:border-foreground focus-visible:border-ring focus-visible:ring-ring/50 h-6 max-w-[190px] cursor-pointer rounded-none border px-1.5 text-xs outline-none focus-visible:ring-1 sm:max-w-[260px]"
            >
              {episodes.map((ep) => {
                const tag =
                  ep.status === "matched"
                    ? "●"
                    : ep.status === "srt_ready"
                      ? "◐"
                      : "○"
                return (
                  <option key={ep.episode_number} value={ep.episode_number}>
                    {tag} Ep {String(ep.episode_number).padStart(2, "0")}{" "}
                    {ep.title ? `· ${ep.title}` : ""}
                  </option>
                )
              })}
            </select>
          </label>
        )}
        <ThemeToggle />
      </div>
    </header>
  )
}

function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme)
  const cycleTheme = useThemeStore((s) => s.cycleTheme)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Theme: ${theme}`}
            onClick={cycleTheme}
          >
            <Icon icon={THEME_ICONS[theme]} />
          </Button>
        }
      />
      <TooltipContent>Theme: {theme} (click to cycle)</TooltipContent>
    </Tooltip>
  )
}
