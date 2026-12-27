import { useMemo, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  BookOpen01Icon,
  Link01Icon,
  RefreshIcon,
  Search01Icon,
  SubtitleIcon,
} from "@hugeicons/core-free-icons"
import type { EpisodeStatus, EpisodeSummary } from "@/types/studio"
import { Icon } from "@/components/shell/Icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { cn } from "@/lib/utils"

type FilterStatus = "all" | EpisodeStatus

export function EpisodesStage() {
  const navigate = useNavigate()
  const episodes = useWorkspaceStore((s) => s.episodes)
  const loading = useWorkspaceStore((s) => s.episodesLoading)
  const error = useWorkspaceStore((s) => s.episodesError)
  const openEp = useWorkspaceStore((s) => s.openEp)
  const setOpenEp = useWorkspaceStore((s) => s.setOpenEp)
  const refreshEpisodes = useWorkspaceStore((s) => s.refreshEpisodes)

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<FilterStatus>("all")

  const counts = useMemo(() => {
    const c = { total: episodes.length, matched: 0, srt_ready: 0, ocr_ready: 0, video_only: 0, tsv: 0, srt: 0 }
    for (const e of episodes) {
      c[e.status]++
      if (e.has_tsv) c.tsv++
      if (e.has_srt) c.srt++
    }
    return c
  }, [episodes])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return episodes.filter((ep) => {
      if (filter !== "all" && ep.status !== filter) return false
      if (!q) return true
      return (
        String(ep.episode_number).includes(q) ||
        `ep${ep.episode_number}`.includes(q) ||
        ep.title.toLowerCase().includes(q)
      )
    })
  }, [episodes, filter, query])

  const openStage = (ep: EpisodeSummary, target: "subtitles" | "align" | "script") => {
    setOpenEp(ep.episode_number)
    const epStr = String(ep.episode_number)
    if (target === "subtitles") {
      void navigate({ to: "/ep/$ep/subtitles", params: { ep: epStr } })
    } else if (target === "align") {
      void navigate({ to: "/ep/$ep/align", params: { ep: epStr } })
    } else {
      void navigate({ to: "/ep/$ep/script", params: { ep: epStr } })
    }
  }

  return (
    <div className="bg-background flex h-full flex-col">
      {/* Top Toolbar (h-8) */}
      <div className="flex h-8 shrink-0 items-center gap-2 border-b px-2.5">
        <div className="relative w-52 sm:w-64">
          <Icon
            icon={Search01Icon}
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter episode # or title…"
            className="pl-6"
          />
        </div>

        <div className="flex shrink-0">
          {(
            [
              ["all", `All (${counts.total})`],
              ["matched", `Aligned (${counts.matched})`],
              ["srt_ready", `SRT Ready (${counts.srt_ready})`],
              ["ocr_ready", `OCR Only (${counts.ocr_ready})`],
            ] as const
          ).map(([id, label], i) => (
            <Button
              key={id}
              size="xs"
              variant={filter === id ? "secondary" : "outline"}
              className={cn(
                "relative tabular-nums focus-visible:z-20",
                i > 0 && "-ml-px",
                filter === id && "z-10",
              )}
              onClick={() => setFilter(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="text-muted-foreground ml-auto hidden items-center gap-2.5 text-[11px] tabular-nums lg:flex">
          <span>OCR {counts.tsv}/{counts.total}</span>
          <span className="text-border">·</span>
          <span>Clean SRT {counts.srt}/{counts.total}</span>
          <span className="text-border">·</span>
          <span className="text-foreground font-medium">
            Aligned {counts.matched}/{counts.total}
          </span>
        </div>

        <Button
          size="icon-xs"
          variant="outline"
          title="Refresh episode index"
          aria-label="Refresh episodes"
          onClick={() => void refreshEpisodes()}
        >
          <Icon icon={RefreshIcon} />
        </Button>
      </div>

      {/* Table Content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && (
          <div className="text-destructive border-b px-3 py-2 text-xs">
            {error}
          </div>
        )}
        {loading && episodes.length === 0 ? (
          <div className="text-muted-foreground p-4 text-xs">
            Loading 80 episodes…
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-background sticky top-0 z-10 border-b">
              <tr className="text-muted-foreground h-7 text-[10px] font-medium tracking-wide uppercase">
                <th className="w-12 border-r px-2.5">Ep</th>
                <th className="border-r px-2.5">Title</th>
                <th className="hidden w-52 border-r px-2.5 md:table-cell">
                  Artifacts
                </th>
                <th className="hidden w-24 border-r px-2.5 text-right sm:table-cell">
                  Cues
                </th>
                <th className="hidden w-20 border-r px-2.5 text-right lg:table-cell">
                  Scenes
                </th>
                <th className="w-24 border-r px-2.5">Stage</th>
                <th className="w-56 px-2.5 text-right">Open</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ep) => {
                const isOpen = ep.episode_number === openEp
                return (
                  <tr
                    key={ep.episode_number}
                    className={cn(
                      "hover:bg-muted/60 border-b transition-colors",
                      isOpen && "bg-foreground/[0.04]",
                    )}
                  >
                    <td className="border-r px-2.5 py-1.5 font-mono text-[11px] font-medium tabular-nums">
                      {String(ep.episode_number).padStart(2, "0")}
                    </td>
                    <td className="border-r px-2.5 py-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-medium">
                          {ep.title || `Episode ${ep.episode_number}`}
                        </span>
                        {isOpen && (
                          <Badge variant="secondary">Active</Badge>
                        )}
                      </div>
                    </td>
                    <td className="hidden border-r px-2.5 py-1.5 md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={ep.has_video ? "secondary" : "outline"}>
                          VID
                        </Badge>
                        <Badge variant={ep.has_tsv ? "secondary" : "outline"}>
                          OCR
                        </Badge>
                        <Badge variant={ep.has_srt ? "success" : "outline"}>
                          SRT
                        </Badge>
                        <Badge variant={ep.has_script ? "secondary" : "outline"}>
                          SCR
                        </Badge>
                        <Badge variant={ep.has_matched ? "success" : "outline"}>
                          LINK
                        </Badge>
                        {ep.has_timestamped && (
                          <Badge variant="success">TS</Badge>
                        )}
                      </div>
                    </td>
                    <td className="hidden border-r px-2.5 py-1.5 text-right font-mono text-[11px] tabular-nums sm:table-cell">
                      {ep.has_matched
                        ? `${ep.tagged_srt_count}/${ep.matched_srt_count}`
                        : ep.srt_count > 0
                          ? ep.srt_count
                          : "—"}
                    </td>
                    <td className="text-muted-foreground hidden border-r px-2.5 py-1.5 text-right font-mono text-[11px] tabular-nums lg:table-cell">
                      {ep.scene_count || "—"}
                    </td>
                    <td className="border-r px-2.5 py-1.5 text-[11px]">
                      {ep.status === "matched" && (
                        <span className="text-success font-medium">Aligned</span>
                      )}
                      {ep.status === "srt_ready" && (
                        <span className="text-chart-2 font-medium">
                          SRT Ready
                        </span>
                      )}
                      {ep.status === "ocr_ready" && (
                        <span className="text-muted-foreground">OCR Only</span>
                      )}
                      {ep.status === "video_only" && (
                        <span className="text-warning">Missing OCR</span>
                      )}
                    </td>
                    <td className="px-2.5 py-1 text-right">
                      <div className="inline-flex">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => openStage(ep, "subtitles")}
                        >
                          <Icon icon={SubtitleIcon} />
                          Subtitles
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          className="-ml-px"
                          onClick={() => openStage(ep, "align")}
                        >
                          <Icon icon={Link01Icon} />
                          Align
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          className="-ml-px"
                          onClick={() => openStage(ep, "script")}
                        >
                          <Icon icon={BookOpen01Icon} />
                          Script
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="text-muted-foreground px-3 py-8 text-center text-xs"
                  >
                    No episodes match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
