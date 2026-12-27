import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "@tanstack/react-router"
import {
  Add01Icon,
  ArrowTurnBackwardIcon,
  Clock01Icon,
  Delete02Icon,
  Download01Icon,
  FloppyDiskIcon,
  GitMergeIcon,
  Scissor01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons"
import type {
  DiffData,
  EpisodeSubtitlesResponse,
  SubtitleEntry,
  SubtitleSource,
} from "@/types/studio"
import { Icon } from "@/components/shell/Icon"
import {
  ColumnToggles,
  Inspector,
  Roll,
  RollMeta,
  RollRow,
  RollSection,
  RollTitle,
} from "@/components/roll/Roll"
import {
  VideoStage,
  type VideoCue,
  type VideoStageHandle,
} from "@/components/video/VideoStage"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { api } from "@/lib/api"
import { computeCharDiff } from "@/lib/diff"
import { FRAME_MS, msToCompactTime, msToSrtTime, srtTimeToMs } from "@/lib/time"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { cn } from "@/lib/utils"

type ListFilter = "all" | "modified" | "merged" | "deleted"

export function SubtitlesStage({
  ep,
  initialData,
}: {
  ep: number
  initialData: EpisodeSubtitlesResponse
}) {
  const router = useRouter()
  const episodes = useWorkspaceStore((s) => s.episodes)
  const episodeMeta = useMemo(
    () => episodes.find((e) => e.episode_number === ep) ?? null,
    [episodes, ep],
  )
  const setOpenEp = useWorkspaceStore((s) => s.setOpenEp)
  const rollOpen = useWorkspaceStore((s) => s.rollOpen)
  const setStatus = useWorkspaceStore((s) => s.setStatus)
  const setDirtySubtitles = useWorkspaceStore((s) => s.setDirtySubtitles)
  const refreshEpisodes = useWorkspaceStore((s) => s.refreshEpisodes)

  const videoRef = useRef<VideoStageHandle>(null)
  const [sourceLoaded, setSourceLoaded] = useState<"clean" | "raw" | "matched" | "none">(
    initialData.sourceLoaded,
  )
  const [availableSources, setAvailableSources] = useState<Array<"clean" | "raw" | "matched">>(
    initialData.availableSources,
  )
  const [subtitles, setSubtitles] = useState<SubtitleEntry[]>(initialData.subtitles)
  const [diff, setDiff] = useState<DiffData | null>(initialData.diff)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  const [filter, setFilter] = useState<ListFilter>("all")
  const [search, setSearch] = useState("")
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [selectedDeletedIdx, setSelectedDeletedIdx] = useState<number | null>(null)
  const [followVideo, setFollowVideo] = useState(true)
  const [startDraft, setStartDraft] = useState(initialData.subtitles[0]?.startTime ?? "")
  const [endDraft, setEndDraft] = useState(initialData.subtitles[0]?.endTime ?? "")

  useEffect(() => {
    setOpenEp(ep)
    if (initialData.subtitles.length > 0) {
      videoRef.current?.seekToMs(initialData.subtitles[0].startMs, false)
    }
    setStatus(
      `Loaded Ep ${ep} (${initialData.sourceLoaded}) · ${initialData.subtitles.length} cues`,
      `content-output/episodes/${ep}/subtitles.srt`,
    )
  }, [ep, initialData, setOpenEp, setStatus])

  useEffect(() => {
    setDirtySubtitles(dirty)
    return () => setDirtySubtitles(false)
  }, [dirty, setDirtySubtitles])

  const loadData = useCallback(
    async (src: SubtitleSource) => {
      setLoading(true)
      try {
        const data = await api.getSubtitles(ep, src)
        setSourceLoaded(data.sourceLoaded)
        setAvailableSources(data.availableSources)
        setSubtitles(data.subtitles)
        setDiff(data.diff)
        setDirty(false)
        setSelectedIdx(0)
        setSelectedDeletedIdx(null)
        if (data.subtitles.length > 0) {
          const first = data.subtitles[0]
          setStartDraft(first.startTime)
          setEndDraft(first.endTime)
          videoRef.current?.seekToMs(first.startMs, false)
        }
        setStatus(
          `Loaded Ep ${ep} (${data.sourceLoaded}) · ${data.subtitles.length} cues`,
          `content-output/episodes/${ep}/subtitles.srt`,
        )
      } catch (err) {
        toast.add({
          type: "error",
          title: "Failed to load subtitles",
          description: err instanceof Error ? err.message : String(err),
        })
      } finally {
        setLoading(false)
      }
    },
    [ep, setStatus],
  )

  const activeSub =
    filter !== "deleted" && subtitles[selectedIdx] ? subtitles[selectedIdx] : null
  const activeDiff =
    activeSub && sourceLoaded === "clean" && diff
      ? diff.byCleanIndex[String(selectedIdx)] ?? null
      : null
  const activeDeleted =
    filter === "deleted" && selectedDeletedIdx !== null && diff
      ? diff.deletedClusters[selectedDeletedIdx] ?? null
      : null

  useEffect(() => {
    if (activeSub) {
      setStartDraft(activeSub.startTime)
      setEndDraft(activeSub.endTime)
    }
  }, [activeSub?.index, activeSub?.startTime, activeSub?.endTime])

  const selectCue = useCallback(
    (idx: number, seek = true) => {
      if (idx < 0 || idx >= subtitles.length) return
      setSelectedIdx(idx)
      setSelectedDeletedIdx(null)
      if (seek) videoRef.current?.seekToMs(subtitles[idx].startMs, false)
    },
    [subtitles],
  )

  const mutateCue = (idx: number, patch: Partial<SubtitleEntry>) => {
    setSubtitles((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item
        const next = { ...item, ...patch }
        next.startTime = msToSrtTime(next.startMs)
        next.endTime = msToSrtTime(next.endMs)
        return next
      }),
    )
    setDirty(true)
  }

  const handleDeleteCue = useCallback(
    (idx: number) => {
      setSubtitles((prev) => {
        const next = prev
          .filter((_, i) => i !== idx)
          .map((item, i) => ({ ...item, index: i + 1 }))
        setSelectedIdx(Math.min(idx, Math.max(0, next.length - 1)))
        return next
      })
      setDirty(true)
    },
    [],
  )

  const handleMergeNext = () => {
    if (selectedIdx >= subtitles.length - 1) return
    const cur = subtitles[selectedIdx]
    const nxt = subtitles[selectedIdx + 1]
    const combinedText =
      cur.text === nxt.text ? cur.text : `${cur.text} ${nxt.text}`.trim()
    setSubtitles((prev) => {
      const next = [...prev]
      next[selectedIdx] = {
        ...cur,
        endMs: Math.max(cur.endMs, nxt.endMs),
        endTime: msToSrtTime(Math.max(cur.endMs, nxt.endMs)),
        text: combinedText,
      }
      next.splice(selectedIdx + 1, 1)
      return next.map((item, i) => ({ ...item, index: i + 1 }))
    })
    setDirty(true)
  }

  const handleSplitAtPlayhead = () => {
    if (!activeSub) return
    const dur = activeSub.endMs - activeSub.startMs
    if (dur < 80) {
      toast.add({
        type: "warning",
        title: "Cue too short to split",
        description: "Duration must be at least 80ms.",
      })
      return
    }
    const playheadMs = videoRef.current?.getCurrentMs() ?? 0
    const splitMs =
      playheadMs > activeSub.startMs + 40 && playheadMs < activeSub.endMs - 40
        ? playheadMs
        : Math.round((activeSub.startMs + activeSub.endMs) / 2)

    const words = activeSub.text.split(/\s+/)
    let leftText = activeSub.text
    let rightText = activeSub.text
    if (words.length >= 2) {
      const mid = Math.ceil(words.length / 2)
      leftText = words.slice(0, mid).join(" ")
      rightText = words.slice(mid).join(" ")
    }

    setSubtitles((prev) => {
      const next = [...prev]
      next.splice(
        selectedIdx,
        1,
        {
          ...activeSub,
          endMs: splitMs,
          endTime: msToSrtTime(splitMs),
          text: leftText,
        },
        {
          ...activeSub,
          startMs: splitMs,
          startTime: msToSrtTime(splitMs),
          text: rightText,
        },
      )
      return next.map((item, i) => ({ ...item, index: i + 1 }))
    })
    setDirty(true)
    toast.add({
      type: "info",
      title: `Split cue #${activeSub.index} at ${msToSrtTime(splitMs)}`,
    })
  }

  const handleInsertAfter = () => {
    const baseEnd = activeSub ? activeSub.endMs : (videoRef.current?.getCurrentMs() ?? 0)
    const startMs = baseEnd + 80
    const endMs = startMs + 1000
    const insertAt = activeSub ? selectedIdx + 1 : subtitles.length
    setSubtitles((prev) => {
      const next = [...prev]
      next.splice(insertAt, 0, {
        index: insertAt + 1,
        startMs,
        endMs,
        startTime: msToSrtTime(startMs),
        endTime: msToSrtTime(endMs),
        text: "新字幕",
      })
      return next.map((item, i) => ({ ...item, index: i + 1 }))
    })
    setSelectedIdx(insertAt)
    setDirty(true)
  }

  const handleRestoreDeleted = (cluster: SubtitleEntry) => {
    setSubtitles((prev) => {
      const next = [...prev, { ...cluster }]
        .sort((a, b) => a.startMs - b.startMs)
        .map((item, i) => ({ ...item, index: i + 1 }))
      const newIdx = next.findIndex(
        (x) => x.startMs === cluster.startMs && x.text === cluster.text,
      )
      setFilter("all")
      setSelectedDeletedIdx(null)
      if (newIdx >= 0) setSelectedIdx(newIdx)
      return next
    })
    setDirty(true)
    toast.add({
      type: "info",
      title: "Restored raw OCR cluster",
      description: `Inserted "${cluster.text}" at ${cluster.startTime} — click Save SRT to persist.`,
    })
  }

  const handleSave = useCallback(
    async (merge = false) => {
      setSaving(true)
      try {
        const res = await api.saveSubtitles(ep, subtitles, { merge })
        setSubtitles(res.subtitles)
        setDiff(res.diff)
        setSourceLoaded("clean")
        setDirty(false)
        void refreshEpisodes()
        void router.invalidate()
        toast.add({
          type: "success",
          title: `Saved ${res.count} cues`,
          description: res.savedPath,
        })
      } catch (err) {
        toast.add({
          type: "error",
          title: "Save failed",
          description: err instanceof Error ? err.message : String(err),
        })
      } finally {
        setSaving(false)
      }
    },
    [ep, subtitles, refreshEpisodes],
  )

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault()
        void handleSave(false)
        return
      }
      if (e.shiftKey && e.code === "Space") {
        e.preventDefault()
        videoRef.current?.togglePlay()
        return
      }
      if (inField) return
      if (e.key === "ArrowDown") {
        e.preventDefault()
        selectCue(selectedIdx + 1)
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        selectCue(selectedIdx - 1)
      } else if ((e.metaKey || e.ctrlKey) && e.key === "Backspace" && activeSub) {
        e.preventDefault()
        handleDeleteCue(selectedIdx)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [activeSub, handleDeleteCue, handleSave, selectCue, selectedIdx])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (filter === "deleted") {
      return (diff?.deletedClusters ?? [])
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => !q || item.text.toLowerCase().includes(q))
    }
    return subtitles
      .map((item, idx) => ({
        item,
        idx,
        info:
          sourceLoaded === "clean" && diff
            ? diff.byCleanIndex[String(idx)] ?? null
            : null,
      }))
      .filter(({ item, info }) => {
        const st = info?.status ?? "unchanged"
        if (filter === "modified" && st !== "modified" && st !== "added")
          return false
        if (filter === "merged" && st !== "merged") return false
        if (!q) return true
        const rawJoin = info?.rawTexts?.join(" ").toLowerCase() ?? ""
        return item.text.toLowerCase().includes(q) || rawJoin.includes(q)
      })
  }, [diff, filter, search, sourceLoaded, subtitles])

  // Surrounding 7 cues for the local timeline ribbon
  const ribbonRange = useMemo(() => {
    const lo = Math.max(0, selectedIdx - 3)
    const hi = Math.min(subtitles.length, lo + 7)
    return subtitles.slice(lo, hi).map((s, offset) => ({ sub: s, idx: lo + offset }))
  }, [selectedIdx, subtitles])

  const videoCues = useMemo<VideoCue[]>(
    () =>
      subtitles.map((s) => ({
        index: s.index,
        startMs: s.startMs,
        endMs: s.endMs,
        text: s.text,
      })),
    [subtitles],
  )

  const handleActiveCueChange = useCallback(
    (cueIdx: number | null, isPlaying: boolean) => {
      if (isPlaying && followVideo && filter !== "deleted" && cueIdx !== null) {
        setSelectedIdx(cueIdx)
      }
    },
    [filter, followVideo],
  )

  const primarySaveBtn = (
    <Button
      size="xs"
      variant="default"
      className={cn(rollOpen && "w-full")}
      disabled={saving || subtitles.length === 0}
      onClick={() => void handleSave(false)}
    >
      <Icon icon={FloppyDiskIcon} />
      {saving ? "Saving…" : dirty ? "Save SRT *" : "Save SRT"}
    </Button>
  )

  return (
    <div className="flex h-full min-h-0">
      {/* Column 1: Roll (Cues list) */}
      <Roll
        title="Subtitles"
        header={
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <RollTitle>Ep {ep} Cues</RollTitle>
            <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
              {subtitles.length}
            </span>
          </div>
        }
        footer={primarySaveBtn}
      >
        {diff && (
          <RollMeta>
            <div className="flex items-center justify-between tabular-nums">
              <span>Raw OCR {diff.summary.rawCount}</span>
              <span>Clean {diff.summary.cleanCount}</span>
            </div>
            <div className="flex items-center justify-between text-[10px] tabular-nums">
              <span className="text-success">Fixed {diff.summary.modified}</span>
              <span className="text-chart-2">Merged {diff.summary.merged}</span>
              <span className="text-destructive">Del {diff.summary.deleted}</span>
            </div>
          </RollMeta>
        )}

        <div className="space-y-1.5 border-b p-2">
          <div className="relative">
            <Icon
              icon={Search01Icon}
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search text or raw OCR…"
              className="pl-6"
            />
          </div>
          <div className="grid grid-cols-4">
            {(
              [
                ["all", "All"],
                ["modified", "Fixed"],
                ["merged", "Merged"],
                ["deleted", "Del"],
              ] as const
            ).map(([id, lbl], i) => (
              <Button
                key={id}
                size="xs"
                variant={filter === id ? "secondary" : "outline"}
                className={cn(
                  "relative px-1 text-[11px] focus-visible:z-20",
                  i > 0 && "-ml-px",
                  filter === id && "z-10",
                )}
                onClick={() => {
                  setFilter(id)
                  if (id === "deleted") setSelectedDeletedIdx(0)
                }}
              >
                {lbl}
              </Button>
            ))}
          </div>
        </div>

        <div className="p-2">
          {loading ? (
            <div className="text-muted-foreground py-4 text-center text-[11px]">
              Loading cues…
            </div>
          ) : filter === "deleted" ? (
            filteredItems.length === 0 ? (
              <div className="text-muted-foreground py-4 text-center text-[11px]">
                No deleted OCR clusters.
              </div>
            ) : (
              filteredItems.map(({ item, idx }) => (
                <RollRow
                  key={`del-${idx}`}
                  active={selectedDeletedIdx === idx}
                  tone="danger"
                  label={item.text}
                  detail={msToCompactTime(item.startMs)}
                  sublabel={
                    <>
                      <span className="font-mono">Raw #{item.index}</span>
                      <span>{item.frames ?? 1}f</span>
                    </>
                  }
                  onClick={() => {
                    setSelectedDeletedIdx(idx)
                    videoRef.current?.seekToMs(item.startMs, false)
                  }}
                />
              ))
            )
          ) : filteredItems.length === 0 ? (
            <div className="text-muted-foreground py-4 text-center text-[11px]">
              No matching cues.
            </div>
          ) : (
            (
              filteredItems as Array<{
                item: SubtitleEntry
                idx: number
                info: DiffData["byCleanIndex"][string] | null
              }>
            ).map(({ item, idx, info }) => {
              const st = info?.status ?? "unchanged"
              const tone =
                st === "modified" || st === "added"
                  ? "success"
                  : st === "merged"
                    ? "active"
                    : "muted"
              return (
                <RollRow
                  key={`${item.index}-${item.startMs}`}
                  active={idx === selectedIdx}
                  tone={tone}
                  label={item.text}
                  detail={
                    st === "modified"
                      ? "Fixed"
                      : st === "merged"
                        ? `×${info?.rawCount}`
                        : msToCompactTime(item.startMs)
                  }
                  sublabel={
                    <>
                      <span className="font-mono tabular-nums">
                        #{item.index} · {msToCompactTime(item.startMs)}
                      </span>
                      {st === "modified" && info?.rawTexts?.[0] && (
                        <span className="truncate opacity-75">
                          {info.rawTexts[0]}
                        </span>
                      )}
                    </>
                  }
                  onClick={() => selectCue(idx)}
                />
              )
            })
          )}
        </div>
      </Roll>

      {/* Column 2: Inspector (Cue Editor + Raw Diff) */}
      <Inspector
        title={
          activeDeleted
            ? `Deleted OCR #${activeDeleted.index}`
            : activeSub
              ? `Cue #${activeSub.index}`
              : "Inspector"
        }
      >
        {activeDeleted ? (
          <>
            <RollSection title="Deleted Raw OCR Cluster">
              <div className="space-y-2 pt-1 text-xs">
                <div className="font-mono text-[11px] tabular-nums">
                  {activeDeleted.startTime} → {activeDeleted.endTime} (
                  {activeDeleted.frames ?? 1}f)
                </div>
                <div className="border-border bg-muted/50 border p-2 text-xs">
                  {activeDeleted.text}
                </div>
                <Button
                  size="xs"
                  variant="default"
                  className="w-full"
                  onClick={() => handleRestoreDeleted(activeDeleted)}
                >
                  <Icon icon={ArrowTurnBackwardIcon} />
                  Restore into Clean SRT
                </Button>
              </div>
            </RollSection>
          </>
        ) : activeSub ? (
          <>
            <RollSection
              title="Timing"
              action={
                <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
                  {activeSub.endMs - activeSub.startMs} ms
                </span>
              }
            >
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <label className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-[10px]">
                    Start
                  </span>
                  <Input
                    value={startDraft}
                    onChange={(e) => setStartDraft(e.target.value)}
                    onBlur={() => {
                      const ms = srtTimeToMs(startDraft)
                      if (ms !== null && ms <= activeSub.endMs)
                        mutateCue(selectedIdx, { startMs: ms })
                      else setStartDraft(activeSub.startTime)
                    }}
                    className="font-mono text-[11px] tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-[10px]">End</span>
                  <Input
                    value={endDraft}
                    onChange={(e) => setEndDraft(e.target.value)}
                    onBlur={() => {
                      const ms = srtTimeToMs(endDraft)
                      if (ms !== null && ms >= activeSub.startMs)
                        mutateCue(selectedIdx, { endMs: ms })
                      else setEndDraft(activeSub.endTime)
                    }}
                    className="font-mono text-[11px] tabular-nums"
                  />
                </label>
              </div>

              <div className="mt-1.5 grid grid-cols-4">
                <Button
                  size="xs"
                  variant="outline"
                  title="Move start -1 frame"
                  onClick={() =>
                    mutateCue(selectedIdx, {
                      startMs: Math.max(0, activeSub.startMs - FRAME_MS),
                    })
                  }
                >
                  In-1f
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  className="-ml-px"
                  title="Set start to current playhead"
                  onClick={() => {
                    const ms = videoRef.current?.getCurrentMs() ?? 0
                    if (ms <= activeSub.endMs)
                      mutateCue(selectedIdx, { startMs: ms })
                  }}
                >
                  Set In
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  className="-ml-px"
                  title="Set end to current playhead"
                  onClick={() => {
                    const ms = videoRef.current?.getCurrentMs() ?? 0
                    if (ms >= activeSub.startMs)
                      mutateCue(selectedIdx, { endMs: ms })
                  }}
                >
                  Set Out
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  className="-ml-px"
                  title="Move end +1 frame"
                  onClick={() =>
                    mutateCue(selectedIdx, {
                      endMs: activeSub.endMs + FRAME_MS,
                    })
                  }
                >
                  Out+1f
                </Button>
              </div>
            </RollSection>

            <RollSection
              title="Subtitle Text"
              action={
                <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
                  {activeSub.text.length} ch
                </span>
              }
            >
              <textarea
                rows={3}
                value={activeSub.text}
                onChange={(e) =>
                  mutateCue(selectedIdx, { text: e.target.value })
                }
                className="border-control bg-background focus-visible:border-ring focus-visible:ring-ring/50 mt-1 w-full resize-y rounded-none border p-2 text-xs leading-relaxed outline-none focus-visible:ring-1"
              />
            </RollSection>

            {activeDiff && activeDiff.rawTexts.length > 0 && (
              <RollSection
                title="Raw OCR vs Clean"
                action={
                  activeDiff.status === "modified" ? (
                    <Badge variant="success">Fixed</Badge>
                  ) : activeDiff.status === "merged" ? (
                    <Badge variant="secondary">
                      Merged ×{activeDiff.rawCount}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Exact</Badge>
                  )
                }
              >
                <div className="space-y-1.5 pt-1 text-[11px]">
                  <div className="border-border bg-muted/40 border p-1.5">
                    <div className="text-muted-foreground mb-0.5 text-[10px] uppercase">
                      Raw OCR ({activeDiff.rawCount} cluster
                      {activeDiff.rawCount > 1 ? "s" : ""})
                    </div>
                    <div className="break-all">
                      {activeDiff.rawTexts.join(" / ")}
                    </div>
                  </div>

                  {activeDiff.status === "modified" && (
                    <div className="border-border bg-background border p-1.5">
                      <div className="text-muted-foreground mb-0.5 text-[10px] uppercase">
                        Character Diff
                      </div>
                      <div className="leading-relaxed break-all">
                        {computeCharDiff(
                          activeDiff.rawTexts[0] ?? "",
                          activeSub.text,
                        ).map((tok, i) => (
                          <span
                            key={i}
                            className={cn(
                              tok.op === "del" &&
                                "bg-destructive/15 text-destructive line-through",
                              tok.op === "ins" &&
                                "bg-success/15 text-success font-medium",
                            )}
                          >
                            {tok.text}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeDiff.rawTexts[0] !== activeSub.text && (
                    <Button
                      size="xs"
                      variant="outline"
                      className="w-full"
                      onClick={() =>
                        mutateCue(selectedIdx, { text: activeDiff.rawTexts[0] })
                      }
                    >
                      <Icon icon={ArrowTurnBackwardIcon} />
                      Revert to Raw OCR
                    </Button>
                  )}
                </div>
              </RollSection>
            )}

            <RollSection title="Cue Actions">
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={handleSplitAtPlayhead}
                >
                  <Icon icon={Scissor01Icon} />
                  Split
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={selectedIdx >= subtitles.length - 1}
                  onClick={handleMergeNext}
                >
                  <Icon icon={GitMergeIcon} />
                  Merge Next
                </Button>
                <Button size="xs" variant="outline" onClick={handleInsertAfter}>
                  <Icon icon={Add01Icon} />
                  Insert After
                </Button>
                <Button
                  size="xs"
                  variant="destructive"
                  onClick={() => handleDeleteCue(selectedIdx)}
                >
                  <Icon icon={Delete02Icon} />
                  Delete
                </Button>
              </div>
            </RollSection>
          </>
        ) : (
          <div className="text-muted-foreground p-3 text-xs">
            Select a cue in the list to inspect or edit it.
          </div>
        )}
      </Inspector>

      {/* Main Stage */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Stage Toolbar (h-8) */}
        <div className="flex h-8 shrink-0 items-center gap-2 border-b px-2">
          <ColumnToggles rollLabel="Cues" inspectorLabel="Inspector" />

          {/* Source Switcher */}
          <div className="flex shrink-0">
            {(
              [
                ["clean", "Clean SRT"],
                ["raw", "Raw OCR"],
                ["matched", "Matched"],
              ] as const
            ).map(([src, label], i) => {
              const avail = availableSources.includes(src)
              const active = sourceLoaded === src
              return (
                <Button
                  key={src}
                  size="xs"
                  variant={active ? "secondary" : "outline"}
                  disabled={!avail}
                  className={cn(
                    "relative focus-visible:z-20",
                    i > 0 && "-ml-px",
                    active && "z-10",
                  )}
                  onClick={() => {
                    void loadData(src)
                  }}
                >
                  {label}
                </Button>
              )
            })}
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <Button
              size="xs"
              variant={followVideo ? "secondary" : "outline"}
              title="Auto-select active cue as video plays"
              onClick={() => setFollowVideo(!followVideo)}
            >
              <Icon icon={Clock01Icon} />
              Follow
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={saving || subtitles.length === 0}
              title="Merge consecutive identical-text cues within 1000ms and save"
              onClick={() => void handleSave(true)}
            >
              <Icon icon={GitMergeIcon} />
              Merge ≤1s
            </Button>
            <Button
              size="xs"
              variant="outline"
              nativeButton={false}
              render={
                <a
                  href={api.downloadSrtUrl(
                    ep,
                    sourceLoaded === "raw"
                      ? "raw"
                      : sourceLoaded === "matched"
                        ? "matched"
                        : "clean",
                  )}
                  download
                />
              }
            >
              <Icon icon={Download01Icon} />
              Export .srt
            </Button>
            {!rollOpen && primarySaveBtn}
          </div>
        </div>

        {/* Video Monitor */}
        <VideoStage
          ref={videoRef}
          episode={episodeMeta}
          cues={videoCues}
          captionText={activeDeleted?.text ?? activeSub?.text ?? ""}
          onActiveCueIndexChange={handleActiveCueChange}
        />

        {/* Context Ribbon: surrounding cues */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2.5">
          <div className="text-muted-foreground mb-1.5 flex items-center justify-between text-[10px] font-medium tracking-wide uppercase">
            <span>Surrounding Cues</span>
            <span className="font-mono tabular-nums">
              {activeSub
                ? `Cue ${activeSub.index} / ${subtitles.length}`
                : `${subtitles.length} total`}
            </span>
          </div>
          <div className="flex flex-col">
            {ribbonRange.map(({ sub, idx }) => {
              const d =
                sourceLoaded === "clean" && diff
                  ? diff.byCleanIndex[String(idx)]
                  : null
              const isCur = idx === selectedIdx && filter !== "deleted"
              return (
                <button
                  key={`${sub.index}-${sub.startMs}`}
                  type="button"
                  onClick={() => selectCue(idx)}
                  className={cn(
                    "border-control bg-background relative -mt-px flex items-center gap-2.5 border px-2 py-1.5 text-left text-xs outline-none first:mt-0 hover:z-20",
                    "hover:border-foreground hover:bg-muted",
                    isCur &&
                      "border-foreground bg-foreground/10 hover:bg-foreground/10 z-10 font-medium",
                  )}
                >
                  <span className="text-muted-foreground w-9 shrink-0 font-mono text-[10px] tabular-nums">
                    #{sub.index}
                  </span>
                  <span className="text-muted-foreground w-24 shrink-0 font-mono text-[10px] tabular-nums">
                    {sub.startTime}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{sub.text}</span>
                  {d && d.status === "modified" && (
                    <Badge variant="success">Fixed</Badge>
                  )}
                  {d && d.status === "merged" && (
                    <Badge variant="secondary">×{d.rawCount}</Badge>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </main>
    </div>
  )
}
