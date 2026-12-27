import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "@tanstack/react-router"
import {
  Alert02Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CodeIcon,
  Copy01Icon,
  Download01Icon,
  FloppyDiskIcon,
  PlayIcon,
  Search01Icon,
  Video01Icon,
} from "@hugeicons/core-free-icons"
import type {
  AlignmentPayload,
  DialogLinePerformance,
  EnrichedScene,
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
import { Progress } from "@/components/ui/progress"
import { toast } from "@/components/ui/toast"
import { api } from "@/lib/api"
import { msToCompactTime, msToSrtTime } from "@/lib/time"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { cn } from "@/lib/utils"

interface SelectedLineTarget {
  sceneNumber: number
  perfIndex: number
  dialogPerfIndex: number
  speaker: string
  linePerf: DialogLinePerformance
}

export function ScriptStage({
  ep,
  initialData,
}: {
  ep: number
  initialData: AlignmentPayload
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

  const videoRef = useRef<VideoStageHandle>(null)
  const sceneRefs = useRef(new Map<number, HTMLElement>())
  const lineRefs = useRef(new Map<string, HTMLDivElement>())

  const [alignment, setAlignment] = useState<AlignmentPayload>(initialData)
  const [jsonExport, setJsonExport] = useState<string>("")
  const loading = false
  const [viewMode, setViewMode] = useState<"script" | "json">("script")
  const [showVideo, setShowVideo] = useState(true)
  const [followVideo, setFollowVideo] = useState(true)
  const [playingLineId, setPlayingLineId] = useState<string | null>(null)

  const [speakerFilter, setSpeakerFilter] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [activeSceneNum, setActiveSceneNum] = useState<number | null>(
    initialData.script.scenes[0]?.sceneNumber ?? null,
  )
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null)

  // Lockstep editor draft state
  const [editSpeaker, setEditSpeaker] = useState("")
  const [editLine, setEditLine] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setOpenEp(ep)
    if (
      initialData.script.scenes[0]?.startMs !== null &&
      initialData.script.scenes[0]?.startMs !== undefined
    ) {
      videoRef.current?.seekToMs(initialData.script.scenes[0].startMs, false)
    }
    setStatus(
      `Timestamped Screenplay · Ep ${ep} · ${initialData.gate.matchedLines}/${initialData.gate.totalLines} lines timestamped (${initialData.gate.lineCoveragePct}%)`,
      `ep${ep}_script_timestamped.json`,
    )
  }, [ep, initialData, setOpenEp, setStatus])

  // Load JSON export lazily when JSON view is opened (with AbortController)
  useEffect(() => {
    if (viewMode !== "json") return
    const ac = new AbortController()
    api
      .getTimestampedExport(ep, ac.signal)
      .then((obj) => {
        if (!ac.signal.aborted) setJsonExport(JSON.stringify(obj, null, 2))
      })
      .catch((err) => {
        if (!ac.signal.aborted)
          toast.add({
            type: "error",
            title: "Export preview failed",
            description: err instanceof Error ? err.message : String(err),
          })
      })
    return () => ac.abort()
  }, [ep, viewMode, alignment])

  // Index all lines & speaker counts
  const { allLines, speakers } = useMemo(() => {
    const list: SelectedLineTarget[] = []
    const spMap = new Map<string, number>()
    if (!alignment) return { allLines: list, speakers: [] as Array<[string, number]> }

    for (const sc of alignment.script.scenes) {
      for (const perf of sc.performances ?? []) {
        if (perf.type !== "dialog") continue
        for (const dp of perf.performances) {
          if (dp.type === "line") {
            list.push({
              sceneNumber: sc.sceneNumber,
              perfIndex: perf.perfIndex,
              dialogPerfIndex: dp.dialogPerfIndex,
              speaker: perf.speaker,
              linePerf: dp,
            })
            spMap.set(perf.speaker, (spMap.get(perf.speaker) ?? 0) + 1)
          }
        }
      }
    }
    const sortedSpeakers = [...spMap.entries()].sort((a, b) => b[1] - a[1])
    return { allLines: list, speakers: sortedSpeakers }
  }, [alignment])

  // Build sorted frame-exact cues for VideoStage (zero parent re-renders during playback;
  // playingLineId only flips once per dialogue line transition)
  const videoCues = useMemo<VideoCue[]>(() => {
    const list: VideoCue[] = []
    for (const item of allLines) {
      for (const sub of item.linePerf.subtitles) {
        list.push({
          index: sub.index,
          startMs: sub.startMs,
          endMs: sub.endMs,
          text: sub.text,
          speaker: item.speaker,
          lineId: item.linePerf.lineId,
        })
      }
    }
    list.sort((a, b) => a.startMs - b.startMs)
    return list
  }, [allLines])

  const handleActiveCueChange = useCallback(
    (cueIdx: number | null) => {
      const nextLid = cueIdx !== null ? (videoCues[cueIdx]?.lineId ?? null) : null
      setPlayingLineId((prev) => (prev === nextLid ? prev : nextLid))
    },
    [videoCues],
  )

  // Auto-scroll screenplay to active video line (instant scroll avoids compositor jank)
  useEffect(() => {
    if (!followVideo || !playingLineId || viewMode !== "script") return
    const el = lineRefs.current.get(playingLineId)
    if (el) el.scrollIntoView({ block: "nearest", behavior: "auto" })
  }, [followVideo, playingLineId, viewMode])

  const handleSelectLine = useCallback((lid: string) => {
    setSelectedLineId(lid)
  }, [])

  const handlePlayMs = useCallback((ms: number, lid: string) => {
    setSelectedLineId(lid)
    videoRef.current?.seekToMs(ms, true)
  }, [])

  const selectedTarget = useMemo(() => {
    if (!selectedLineId) return allLines[0] ?? null
    return allLines.find((x) => x.linePerf.lineId === selectedLineId) ?? null
  }, [allLines, selectedLineId])

  useEffect(() => {
    if (selectedTarget) {
      setEditSpeaker(selectedTarget.speaker)
      setEditLine(selectedTarget.linePerf.line)
    }
  }, [
    selectedTarget?.linePerf.lineId,
    selectedTarget?.speaker,
    selectedTarget?.linePerf.line,
  ])

  const handleSaveLockstep = async () => {
    if (!selectedTarget) return
    setSaving(true)
    try {
      const res = await api.editScriptLockstep(ep, {
        sceneNumber: selectedTarget.sceneNumber,
        perfIndex: selectedTarget.perfIndex,
        dialogPerfIndex: selectedTarget.dialogPerfIndex,
        speaker: editSpeaker.trim(),
        line: editLine.trim(),
      })
      setAlignment(res.alignment)
      void router.invalidate()
      toast.add({
        type: res.warnings.length ? "warning" : "success",
        title: `Lockstep saved (${res.syncedFiles.length} files)`,
        description: res.warnings[0] ?? res.syncedFiles.join(" · "),
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Lockstep save failed",
        description: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setSaving(false)
    }
  }

  const primaryExportBtn = (
    <Button
      size="xs"
      variant="default"
      className={cn(rollOpen && "w-full")}
      nativeButton={false}
      render={<a href={api.downloadTimestampedUrl(ep)} download />}
    >
      <Icon icon={Download01Icon} />
      Export Timestamped JSON
    </Button>
  )

  return (
    <div className="flex h-full min-h-0">
      {/* Column 1: Roll (Scene Outline & Speaker Filter) */}
      <Roll
        title="Screenplay Outline"
        header={
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <RollTitle>Ep {ep} Script</RollTitle>
            <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
              {alignment?.script.scenes.length ?? 0} sc
            </span>
          </div>
        }
        footer={primaryExportBtn}
      >
        {alignment && (
          <RollMeta>
            <div className="flex items-center justify-between tabular-nums">
              <span>Timestamped lines</span>
              <span className="text-foreground font-medium">
                {alignment.gate.matchedLines}/{alignment.gate.totalLines} (
                {alignment.gate.lineCoveragePct}%)
              </span>
            </div>
            <Progress value={alignment.gate.lineCoveragePct} />
          </RollMeta>
        )}

        <RollSection title="Scenes">
          <div className="pt-1">
            {alignment?.script.scenes.map((sc) => (
              <RollRow
                key={sc.sceneNumber}
                active={activeSceneNum === sc.sceneNumber}
                tone={
                  !sc.schemaValid
                    ? "danger"
                    : sc.matchedLines > 0
                      ? "success"
                      : "muted"
                }
                label={sc.rawDescription}
                detail={
                  sc.type === "cutscene"
                    ? "cut"
                    : `${sc.matchedLines}/${sc.totalLines}`
                }
                sublabel={
                  <>
                    <span className="font-mono">S{sc.sceneNumber}</span>
                    <span className="font-mono tabular-nums">
                      {sc.startMs !== null ? msToCompactTime(sc.startMs) : "—"}
                    </span>
                  </>
                }
                onClick={() => {
                  setActiveSceneNum(sc.sceneNumber)
                  setViewMode("script")
                  const el = sceneRefs.current.get(sc.sceneNumber)
                  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
                  if (sc.startMs !== null) {
                    videoRef.current?.seekToMs(sc.startMs, false)
                  }
                }}
              />
            ))}
          </div>
        </RollSection>

        <RollSection
          title="Speakers"
          action={
            speakerFilter && (
              <button
                type="button"
                onClick={() => setSpeakerFilter(null)}
                className="text-foreground text-[10px] underline underline-offset-2"
              >
                Clear
              </button>
            )
          }
        >
          <div className="pt-1">
            {speakers.slice(0, 14).map(([name, count]) => (
              <RollRow
                key={name}
                active={speakerFilter === name}
                label={name}
                detail={count}
                onClick={() =>
                  setSpeakerFilter((prev) => (prev === name ? null : name))
                }
              />
            ))}
          </div>
        </RollSection>
      </Roll>

      {/* Column 2: Inspector (Derived Timestamps + Lockstep 4-File Editor) */}
      <Inspector
        title={selectedTarget ? selectedTarget.linePerf.lineId : "Line Inspector"}
      >
        {selectedTarget ? (
          <>
            <RollSection
              title="Derived Timestamps"
              action={
                selectedTarget.linePerf.startMs !== null ? (
                  <Badge variant="success">Connected</Badge>
                ) : (
                  <Badge variant="outline">Unmatched</Badge>
                )
              }
            >
              {selectedTarget.linePerf.startMs !== null &&
              selectedTarget.linePerf.endMs !== null ? (
                <div className="space-y-1.5 pt-1">
                  <div className="border-border bg-muted/40 flex items-center justify-between border px-2 py-1.5 font-mono text-[11px] tabular-nums">
                    <span>
                      {selectedTarget.linePerf.startTime} →{" "}
                      {selectedTarget.linePerf.endTime}
                    </span>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      if (selectedTarget.linePerf.startMs !== null) {
                        videoRef.current?.seekToMs(
                          selectedTarget.linePerf.startMs,
                          true,
                        )
                      }
                    }}
                  >
                    <Icon icon={PlayIcon} />
                    Play Line in Video (
                    {selectedTarget.linePerf.endMs -
                      selectedTarget.linePerf.startMs}{" "}
                    ms)
                  </Button>

                  <div className="space-y-1 pt-1">
                    <div className="text-muted-foreground text-[10px] uppercase">
                      Backing SRT Cues ({selectedTarget.linePerf.subtitles.length})
                    </div>
                    {selectedTarget.linePerf.subtitles.map((sub) => (
                      <button
                        key={sub.index}
                        type="button"
                        onClick={() =>
                          videoRef.current?.seekToMs(sub.startMs, true)
                        }
                        className="border-control bg-background hover:border-foreground hover:bg-muted flex w-full flex-col gap-0.5 border p-1.5 text-left"
                      >
                        <div className="text-muted-foreground flex w-full justify-between font-mono text-[10px] tabular-nums">
                          <span>#{sub.index}</span>
                          <span>
                            {msToSrtTime(sub.startMs)} →{" "}
                            {msToSrtTime(sub.endMs)}
                          </span>
                        </div>
                        <div className="text-xs">{sub.text}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-muted-foreground py-2 text-[11px]">
                  No SRT cue currently points to{" "}
                  <span className="font-mono">
                    {selectedTarget.linePerf.lineId}
                  </span>
                  . Connect it in the Align stage (or leave unmatched if it is a
                  DVD-exclusive cut).
                </div>
              )}
            </RollSection>

            <RollSection title="4-File Lockstep Editor">
              <div className="space-y-1.5 pt-1">
                <label className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-[10px]">
                    Speaker
                  </span>
                  <Input
                    value={editSpeaker}
                    onChange={(e) => setEditSpeaker(e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-[10px]">
                    Audited Line (with punctuation)
                  </span>
                  <textarea
                    rows={4}
                    value={editLine}
                    onChange={(e) => setEditLine(e.target.value)}
                    className="border-control bg-background focus-visible:border-ring focus-visible:ring-ring/50 w-full resize-y rounded-none border p-2 text-xs leading-relaxed outline-none focus-visible:ring-1"
                  />
                </label>
                <div className="text-muted-foreground text-[10px] leading-snug">
                  Syncs scene_{selectedTarget.sceneNumber}.json, scene_
                  {selectedTarget.sceneNumber}.txt, script.txt &amp;
                  community-scripts-audited.txt with schema validation.
                </div>
                <Button
                  size="xs"
                  variant="default"
                  className="w-full"
                  disabled={saving}
                  onClick={() => void handleSaveLockstep()}
                >
                  <Icon icon={FloppyDiskIcon} />
                  {saving ? "Syncing…" : "Save Lockstep"}
                </Button>
              </div>
            </RollSection>
          </>
        ) : (
          <div className="text-muted-foreground p-3 text-xs">
            Select any screenplay line to view its derived timestamps or edit it
            in lockstep.
          </div>
        )}
      </Inspector>

      {/* Main Stage */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Stage Toolbar (h-8) */}
        <div className="flex h-8 shrink-0 items-center gap-2 border-b px-2">
          <ColumnToggles rollLabel="Outline" inspectorLabel="Inspector" />

          {/* View Mode Toggle */}
          <div className="flex shrink-0">
            <Button
              size="xs"
              variant={viewMode === "script" ? "secondary" : "outline"}
              className={cn("relative", viewMode === "script" && "z-10")}
              onClick={() => setViewMode("script")}
            >
              <Icon icon={BookOpen01Icon} />
              Timestamped Script
            </Button>
            <Button
              size="xs"
              variant={viewMode === "json" ? "secondary" : "outline"}
              className={cn("relative -ml-px", viewMode === "json" && "z-10")}
              onClick={() => setViewMode("json")}
            >
              <Icon icon={CodeIcon} />
              JSON Preview
            </Button>
          </div>

          {viewMode === "script" && (
            <div className="relative w-44 sm:w-56">
              <Icon
                icon={Search01Icon}
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lines or speakers…"
                className="pl-6"
              />
            </div>
          )}

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {viewMode === "script" && (
              <>
                <Button
                  size="xs"
                  variant={followVideo ? "secondary" : "outline"}
                  title="Auto-scroll screenplay as video plays"
                  onClick={() => setFollowVideo(!followVideo)}
                >
                  <Icon icon={Clock01Icon} />
                  Follow
                </Button>
                <Button
                  size="xs"
                  variant={showVideo ? "secondary" : "outline"}
                  onClick={() => setShowVideo(!showVideo)}
                >
                  <Icon icon={Video01Icon} />
                  Video
                </Button>
              </>
            )}
            {viewMode === "json" && (
              <Button
                size="xs"
                variant="outline"
                disabled={!jsonExport}
                onClick={() => {
                  void navigator.clipboard.writeText(jsonExport)
                  toast.add({
                    type: "success",
                    title: "Copied timestamped screenplay JSON",
                  })
                }}
              >
                <Icon icon={Copy01Icon} />
                Copy JSON
              </Button>
            )}
            {!rollOpen && primaryExportBtn}
          </div>
        </div>

        {/* Video Monitor synced to screenplay */}
        {showVideo && viewMode === "script" && (
          <VideoStage
            ref={videoRef}
            episode={episodeMeta}
            compact
            cues={videoCues}
            captionText={selectedTarget?.linePerf.line ?? ""}
            captionSpeaker={selectedTarget?.speaker}
            captionLineId={selectedTarget?.linePerf.lineId}
            onActiveCueIndexChange={handleActiveCueChange}
          />
        )}

        {/* Content Surface */}
        {loading ? (
          <div className="text-muted-foreground p-4 text-xs">
            Loading timestamped screenplay…
          </div>
        ) : viewMode === "json" ? (
          <div className="min-h-0 flex-1 overflow-auto p-3">
            <pre className="border-border bg-muted/30 border p-3 font-mono text-[11px] leading-relaxed">
              {jsonExport || "Generating timestamped screenplay JSON…"}
            </pre>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            <div className="mx-auto max-w-4xl space-y-6">
              {/* Episode Title Sheet Header */}
              <div className="border-b pb-2.5">
                <h1 className="text-base font-semibold tracking-tight">
                  {alignment?.title || `Episode ${ep}`}
                </h1>
                {alignment && (
                  <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
                    <span>{alignment.script.scenes.length} scenes</span>
                    <span>·</span>
                    <span>
                      {alignment.gate.matchedLines} / {alignment.gate.totalLines}{" "}
                      lines timestamped ({alignment.gate.lineCoveragePct}%)
                    </span>
                    <span>·</span>
                    <span>
                      {alignment.gate.taggedSubtitles} /{" "}
                      {alignment.gate.totalSubtitles} subtitle cues linked
                    </span>
                  </div>
                )}
              </div>

              {alignment?.script.scenes.map((scene) => (
                <TimestampedSceneView
                  key={scene.sceneNumber}
                  scene={scene}
                  speakerFilter={speakerFilter}
                  search={search}
                  selectedLineId={selectedTarget?.linePerf.lineId ?? null}
                  playingLineId={playingLineId}
                  sceneRefs={sceneRefs}
                  lineRefs={lineRefs}
                  onSelectLine={handleSelectLine}
                  onPlayMs={handlePlayMs}
                />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

const TimestampedSceneView = memo(function TimestampedSceneView({
  scene,
  speakerFilter,
  search,
  selectedLineId,
  playingLineId,
  sceneRefs,
  lineRefs,
  onSelectLine,
  onPlayMs,
}: {
  scene: EnrichedScene
  speakerFilter: string | null
  search: string
  selectedLineId: string | null
  playingLineId: string | null
  sceneRefs: React.MutableRefObject<Map<number, HTMLElement>>
  lineRefs: React.MutableRefObject<Map<string, HTMLDivElement>>
  onSelectLine: (lineId: string) => void
  onPlayMs: (ms: number, lineId: string) => void
}) {
  const q = search.trim().toLowerCase()

  if (scene.type === "cutscene") {
    if (speakerFilter || (q && !scene.rawDescription.toLowerCase().includes(q)))
      return null
    return (
      <section
        ref={(el) => {
          if (el) sceneRefs.current.set(scene.sceneNumber, el)
        }}
        className="border-border bg-muted/40 border px-3 py-2 text-xs"
      >
        <span className="text-muted-foreground mr-2 font-mono text-[10px]">
          SCENE {scene.sceneNumber}
        </span>
        <span className="font-medium">{scene.rawDescription}</span>
      </section>
    )
  }

  const perfs = scene.performances ?? []

  return (
    <section
      ref={(el) => {
        if (el) sceneRefs.current.set(scene.sceneNumber, el)
      }}
      className="space-y-1.5"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 280px" }}
    >
      {/* Scene Header */}
      <div className="bg-background sticky top-0 z-10 flex items-center justify-between gap-2 border-b py-1.5">
        <div className="flex items-center gap-2">
          <span className="bg-foreground text-background px-1.5 py-0.5 font-mono text-[10px] font-medium">
            S{scene.sceneNumber}
          </span>
          <h2 className="text-xs font-semibold">{scene.rawDescription}</h2>
          {!scene.schemaValid && (
            <Badge variant="destructive" title={scene.schemaError ?? undefined}>
              <Icon icon={Alert02Icon} />
              Schema
            </Badge>
          )}
          {scene.schemaValid && (
            <Icon
              icon={CheckmarkCircle02Icon}
              className="text-success size-3"
            />
          )}
        </div>
        <div className="text-muted-foreground flex items-center gap-2 font-mono text-[10px] tabular-nums">
          {scene.startMs !== null && scene.endMs !== null && (
            <span>
              {msToCompactTime(scene.startMs)} – {msToCompactTime(scene.endMs)}
            </span>
          )}
          <span>
            {scene.matchedLines}/{scene.totalLines}
          </span>
        </div>
      </div>

      {/* Performances */}
      <div className="flex flex-col">
        {perfs.map((perf) => {
          if (perf.type === "action") {
            if (speakerFilter) return null
            if (q && !perf.description.toLowerCase().includes(q)) return null
            return (
              <div
                key={`a-${perf.perfIndex}`}
                className="text-muted-foreground py-1.5 pl-28 text-xs italic"
              >
                （{perf.description}）
              </div>
            )
          }

          if (speakerFilter && perf.speaker !== speakerFilter) return null

          return (
            <div key={`d-${perf.perfIndex}`} className="flex flex-col">
              {perf.performances.map((dp) => {
                if (dp.type === "speaker-action") {
                  if (q) return null
                  return (
                    <div
                      key={`sa-${dp.dialogPerfIndex}`}
                      className="text-muted-foreground py-0.5 pl-28 text-[11px]"
                    >
                      {perf.speaker}（{dp.description}）
                    </div>
                  )
                }
                if (dp.type === "reaction") {
                  if (q) return null
                  return (
                    <div
                      key={`r-${dp.dialogPerfIndex}`}
                      className="text-muted-foreground py-0.5 pl-28 text-[11px]"
                    >
                      〔{dp.reactor}：{dp.description}〕
                    </div>
                  )
                }

                const linePerf = dp as DialogLinePerformance
                if (
                  q &&
                  !linePerf.line.toLowerCase().includes(q) &&
                  !perf.speaker.toLowerCase().includes(q) &&
                  !linePerf.lineId.toLowerCase().includes(q)
                ) {
                  return null
                }

                const isSelected = linePerf.lineId === selectedLineId
                const isPlaying = linePerf.lineId === playingLineId

                return (
                  <div
                    key={linePerf.lineId}
                    ref={(el) => {
                      if (el) lineRefs.current.set(linePerf.lineId, el)
                      else lineRefs.current.delete(linePerf.lineId)
                    }}
                    onClick={() => onSelectLine(linePerf.lineId)}
                    className={cn(
                      "relative -mt-px flex cursor-pointer items-start gap-3 border px-2.5 py-2 transition-colors first:mt-0",
                      isPlaying
                        ? "border-foreground bg-foreground/10 z-20"
                        : isSelected
                          ? "border-control bg-muted/60 z-10"
                          : "border-border bg-background hover:bg-muted/40",
                    )}
                  >
                    {/* Timestamp Column */}
                    <div className="w-24 shrink-0 pt-0.5">
                      {linePerf.startMs !== null ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (linePerf.startMs !== null) {
                              onPlayMs(linePerf.startMs, linePerf.lineId)
                            }
                          }}
                          className={cn(
                            "border-control bg-background hover:border-foreground hover:bg-muted inline-flex h-5 items-center gap-1 border px-1.5 font-mono text-[10px] tabular-nums",
                            isPlaying &&
                              "border-foreground bg-foreground text-background hover:bg-foreground",
                          )}
                          title={`${linePerf.startTime} → ${linePerf.endTime}`}
                        >
                          <Icon icon={PlayIcon} className="size-2.5" />
                          {msToCompactTime(linePerf.startMs)}
                        </button>
                      ) : (
                        <span className="text-muted-foreground font-mono text-[10px]">
                          {linePerf.sandwichedUnmatched ? "DVD cut" : "—"}
                        </span>
                      )}
                    </div>

                    {/* Dialogue Body + Connected Subtitles */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 text-[13px] leading-relaxed">
                        <span className="font-semibold">{perf.speaker}：</span>
                        <span>{linePerf.line}</span>
                        <span className="text-muted-foreground ml-auto font-mono text-[10px]">
                          {linePerf.lineId}
                        </span>
                      </div>

                      {linePerf.subtitles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          {linePerf.subtitles.map((sub) => (
                            <button
                              key={sub.index}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onPlayMs(sub.startMs, linePerf.lineId)
                              }}
                              className="border-border bg-muted/50 text-muted-foreground hover:border-foreground hover:text-foreground inline-flex items-center gap-1 border px-1.5 py-0.5 text-[10px]"
                            >
                              <span className="font-mono tabular-nums">
                                {msToCompactTime(sub.startMs)}
                              </span>
                              <span>{sub.text}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </section>
  )
})
