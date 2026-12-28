import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "@tanstack/react-router"
import {
  Alert02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  FloppyDiskIcon,
  Link01Icon,
  MagicWand01Icon,
  PlayIcon,
  Scissor01Icon,
  Search01Icon,
  Unlink01Icon,
  Video01Icon,
} from "@hugeicons/core-free-icons"
import type {
  AlignedSubtitle,
  AlignmentPayload,
  DialogLinePerformance,
  EnrichedScene,
  UnmatchedReason,
  UnmatchedSource,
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
import { SettingsSection } from "@/components/roll/SettingsSidebar"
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
import { computeCoverage } from "@/lib/diff"
import { msToCompactTime, msToSrtTime } from "@/lib/time"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { cn } from "@/lib/utils"

type AlignFilter = "all" | "issues" | "lowSim" | "untagged" | "order"

interface FlatLineRef {
  lineId: string
  sceneNumber: number
  perfIndex: number
  dialogPerfIndex: number
  speaker: string
  line: string
  textToMatch: string
  orderIndex: number
}

function formatLineId(lid: string | null): string {
  if (!lid) return "—"
  return lid
}

export function AlignStage({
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
  const setDirtyAlignment = useWorkspaceStore((s) => s.setDirtyAlignment)
  const refreshEpisodes = useWorkspaceStore((s) => s.refreshEpisodes)

  const videoRef = useRef<VideoStageHandle>(null)
  const lineRefs = useRef(new Map<string, HTMLDivElement>())

  const [alignment, setAlignment] = useState<AlignmentPayload>(initialData)
  const [subtitles, setSubtitles] = useState<AlignedSubtitle[]>(initialData.subtitles)
  const [unmatchedReasons, setUnmatchedReasons] = useState<
    Record<string, UnmatchedReason>
  >(() => {
    const map: Record<string, UnmatchedReason> = {}
    for (const sc of initialData.script.scenes) {
      for (const perf of sc.performances ?? []) {
        if (perf.type !== "dialog") continue
        for (const dp of perf.performances) {
          if (
            dp.type === "line" &&
            (dp.unmatchedReason === "unsubtitled" ||
              dp.unmatchedReason === "dvd_cut")
          ) {
            map[dp.lineId] = dp.unmatchedReason
          }
        }
      }
    }
    return map
  })
  const [unmatchedSources, setUnmatchedSources] = useState<
    Record<string, UnmatchedSource>
  >(() => {
    const map: Record<string, UnmatchedSource> = {}
    for (const sc of initialData.script.scenes) {
      for (const perf of sc.performances ?? []) {
        if (perf.type !== "dialog") continue
        for (const dp of perf.performances) {
          if (
            dp.type === "line" &&
            (dp.unmatchedReason === "unsubtitled" ||
              dp.unmatchedReason === "dvd_cut")
          ) {
            map[dp.lineId] = dp.unmatchedSource === "ai" ? "ai" : "human"
          }
        }
      }
    }
    return map
  })
  const loading = false
  const [matching, setMatching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  const [filter, setFilter] = useState<AlignFilter>("all")
  const [search, setSearch] = useState("")
  const [scriptSearch, setScriptSearch] = useState("")
  const [onlyDvdCuts, setOnlyDvdCuts] = useState(false)
  const [activeCutClusterIdx, setActiveCutClusterIdx] = useState(0)
  const [focusedCutLineId, setFocusedCutLineId] = useState<string | null>(null)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [showVideo, setShowVideo] = useState(true)
  const [followVideo, setFollowVideo] = useState(true)

  // Quick lockstep editor state
  const [editSpeaker, setEditSpeaker] = useState("")
  const [editLine, setEditLine] = useState("")
  const [savingLockstep, setSavingLockstep] = useState(false)

  useEffect(() => {
    setOpenEp(ep)
    if (initialData.subtitles.length > 0) {
      videoRef.current?.seekToMs(initialData.subtitles[0].startMs, false)
    }
    setStatus(
      `Ep ${ep} alignment · ${initialData.gate.taggedSubtitles}/${initialData.gate.totalSubtitles} cues linked · ${initialData.gate.matchedLines}/${initialData.gate.totalLines} lines (${initialData.gate.lineCoveragePct}%)`,
      initialData.hasCleanMatch
        ? `episodes/${ep}/${initialData.cleanMatchDir}/subtitles_with_id.srt`
        : `episodes/${ep}/clean_match/ (unsaved)`,
    )
  }, [ep, initialData, setOpenEp, setStatus])

  useEffect(() => {
    setDirtyAlignment(dirty)
    return () => setDirtyAlignment(false)
  }, [dirty, setDirtyAlignment])

  // Flatten script lines in monotonic order
  const flatLines = useMemo<FlatLineRef[]>(() => {
    if (!alignment) return []
    const list: FlatLineRef[] = []
    for (const sc of alignment.script.scenes) {
      for (const perf of sc.performances ?? []) {
        if (perf.type !== "dialog") continue
        for (const dp of perf.performances) {
          if (dp.type === "line") {
            list.push({
              lineId: dp.lineId,
              sceneNumber: sc.sceneNumber,
              perfIndex: perf.perfIndex,
              dialogPerfIndex: dp.dialogPerfIndex,
              speaker: perf.speaker,
              line: dp.line,
              textToMatch: dp.textToMatch,
              orderIndex: list.length,
            })
          }
        }
      }
    }
    return list
  }, [alignment])

  const lineById = useMemo(() => {
    const map = new Map<string, FlatLineRef>()
    for (const ln of flatLines) map.set(ln.lineId, ln)
    return map
  }, [flatLines])

  // Live recomputation of coverage, order violations, derived line timestamps, and gate!
  const live = useMemo(() => {
    let maxOrd = -1
    const subsByLine = new Map<string, AlignedSubtitle[]>()
    let orphanCount = 0
    let untaggedCount = 0
    let orderViolationCount = 0
    let lowSimCount = 0

    const evaluated: AlignedSubtitle[] = subtitles.map((s, i) => {
      const lid = s.lineId || null
      if (!lid) {
        untaggedCount++
        return {
          ...s,
          index: i + 1,
          speaker: null,
          coverage: null,
          orphan: false,
          orderViolation: false,
          lowSim: false,
        }
      }
      const ref = lineById.get(lid)
      if (!ref) {
        orphanCount++
        return {
          ...s,
          index: i + 1,
          speaker: null,
          coverage: null,
          orphan: true,
          orderViolation: false,
          lowSim: false,
        }
      }
      const cov = computeCoverage(s.text, ref.textToMatch)
      const isLow = cov < 0.75
      if (isLow) lowSimCount++
      let violation = false
      if (ref.orderIndex < maxOrd) {
        violation = true
        orderViolationCount++
      } else {
        maxOrd = ref.orderIndex
      }
      const entry: AlignedSubtitle = {
        ...s,
        index: i + 1,
        speaker: ref.speaker,
        coverage: cov,
        orphan: false,
        orderViolation: violation,
        lowSim: isLow,
      }
      const arr = subsByLine.get(lid)
      if (arr) arr.push(entry)
      else subsByLine.set(lid, [entry])
      return entry
    })

    // Matched order span for sandwiched-unmatched detection
    const matchedOrds: number[] = []
    for (const lid of subsByLine.keys()) {
      const ref = lineById.get(lid)
      if (ref) matchedOrds.push(ref.orderIndex)
    }
    const minOrd = matchedOrds.length ? Math.min(...matchedOrds) : -1
    const maxMatchedOrd = matchedOrds.length ? Math.max(...matchedOrds) : -1

    const lineTimestamps = new Map<
      string,
      {
        startMs: number
        endMs: number
        subs: AlignedSubtitle[]
      }
    >()
    for (const [lid, arr] of subsByLine.entries()) {
      lineTimestamps.set(lid, {
        startMs: Math.min(...arr.map((x) => x.startMs)),
        endMs: Math.max(...arr.map((x) => x.endMs)),
        subs: arr,
      })
    }

    const totalLines = flatLines.length
    const matchedLines = lineTimestamps.size
    const taggedSubtitles = evaluated.length - untaggedCount

    // Group sandwiched unmatched lines into contiguous DVD Cut? clusters with exact surrounding video gaps
    interface DvdCutCluster {
      id: number
      firstLineId: string
      sceneNumber: number
      startOrd: number
      endOrd: number
      lineIds: string[]
      isIsolated: boolean
      previewText: string
      prevCueIdx: number | null
      gapStartMs: number | null
      gapEndMs: number | null
      gapMs: number | null
    }
    const dvdCutClusters: DvdCutCluster[] = []
    const dvdCutByLine = new Map<string, DvdCutCluster>()
    const dvdCutContextLineIds = new Set<string>()

    if (minOrd !== -1 && maxMatchedOrd !== -1) {
      let i = minOrd + 1
      while (i < maxMatchedOrd) {
        const ln = flatLines[i]
        if (!lineTimestamps.has(ln.lineId) && !unmatchedReasons[ln.lineId]) {
          const startOrd = i
          const ids: string[] = []
          while (
            i < maxMatchedOrd &&
            !lineTimestamps.has(flatLines[i].lineId) &&
            !unmatchedReasons[flatLines[i].lineId]
          ) {
            ids.push(flatLines[i].lineId)
            i++
          }
          const endOrd = i - 1
          // Find preceding & following matched line timestamps
          let prevTs: { startMs: number; endMs: number; subs: AlignedSubtitle[] } | undefined
          for (let p = startOrd - 1; p >= 0; p--) {
            const candidate = lineTimestamps.get(flatLines[p].lineId)
            if (candidate) {
              prevTs = candidate
              dvdCutContextLineIds.add(flatLines[p].lineId)
              break
            }
          }
          let nextTs: { startMs: number; endMs: number; subs: AlignedSubtitle[] } | undefined
          for (let n = endOrd + 1; n < flatLines.length; n++) {
            const candidate = lineTimestamps.get(flatLines[n].lineId)
            if (candidate) {
              nextTs = candidate
              dvdCutContextLineIds.add(flatLines[n].lineId)
              break
            }
          }
          const gapStartMs = prevTs ? prevTs.endMs : null
          const gapEndMs = nextTs ? nextTs.startMs : null
          const gapMs =
            gapStartMs !== null && gapEndMs !== null
              ? Math.max(0, gapEndMs - gapStartMs)
              : null
          const prevSub = prevTs?.subs[prevTs.subs.length - 1]
          const cluster: DvdCutCluster = {
            id: dvdCutClusters.length,
            firstLineId: ids[0],
            sceneNumber: flatLines[startOrd].sceneNumber,
            startOrd,
            endOrd,
            lineIds: ids,
            isIsolated: ids.length === 1,
            previewText: `${flatLines[startOrd].speaker}：${flatLines[startOrd].line}`,
            prevCueIdx: prevSub ? prevSub.index - 1 : null,
            gapStartMs,
            gapEndMs,
            gapMs,
          }
          dvdCutClusters.push(cluster)
          for (const lid of ids) {
            dvdCutByLine.set(lid, cluster)
            dvdCutContextLineIds.add(lid)
          }
        } else {
          i++
        }
      }
    }

    const dvdCutLineCount = dvdCutByLine.size
    const isolatedCutCount = dvdCutClusters.filter((c) => c.isIsolated).length

    // Auto-detect space-bounded combined subtitle cards adjacent to unmatched lines
    interface SplitSuggestion {
      cueIdx: number
      cueNumber: number
      leftText: string
      leftLineId: string
      rightText: string
      rightLineId: string
    }
    const splitSuggestions = new Map<string, SplitSuggestion>()
    for (let i = 0; i < flatLines.length; i++) {
      const ln = flatLines[i]
      if (lineTimestamps.has(ln.lineId) || unmatchedReasons[ln.lineId]) continue
      const nln = ln.textToMatch.replace(/\s+/g, "")
      if (!nln) continue
      // Check space-bounded suffix of last cue of previous line
      if (i > 0) {
        const prevLn = flatLines[i - 1]
        const prevTs = lineTimestamps.get(prevLn.lineId)
        const lastSub = prevTs?.subs[prevTs.subs.length - 1]
        if (lastSub) {
          const t = lastSub.text.trim()
          if (t.endsWith(` ${nln}`) && t.length > nln.length + 1) {
            splitSuggestions.set(ln.lineId, {
              cueIdx: lastSub.index - 1,
              cueNumber: lastSub.index,
              leftText: t.slice(0, t.length - nln.length - 1).trim(),
              leftLineId: prevLn.lineId,
              rightText: nln,
              rightLineId: ln.lineId,
            })
            continue
          }
        }
      }
      // Check space-bounded prefix of first cue of next line
      if (i + 1 < flatLines.length) {
        const nextLn = flatLines[i + 1]
        const nextTs = lineTimestamps.get(nextLn.lineId)
        const firstSub = nextTs?.subs[0]
        if (firstSub) {
          const t = firstSub.text.trim()
          if (t.startsWith(`${nln} `) && t.length > nln.length + 1) {
            splitSuggestions.set(ln.lineId, {
              cueIdx: firstSub.index - 1,
              cueNumber: firstSub.index,
              leftText: nln,
              leftLineId: ln.lineId,
              rightText: t.slice(nln.length + 1).trim(),
              rightLineId: nextLn.lineId,
            })
          }
        }
      }
    }

    return {
      evaluated,
      lineTimestamps,
      minOrd,
      maxMatchedOrd,
      dvdCutClusters,
      dvdCutByLine,
      dvdCutContextLineIds,
      splitSuggestions,
      stats: {
        schemaOk: alignment?.gate.schemaOk ?? true,
        orphanCount,
        untaggedCount,
        orderViolationCount,
        lowSimCount,
        dvdCutLineCount,
        dvdCutClusterCount: dvdCutClusters.length,
        isolatedCutCount,
        srtParity: dirty ? false : (alignment?.gate.srtParity ?? false),
        taggedSubtitles,
        totalSubtitles: evaluated.length,
        matchedLines,
        totalLines,
        lineCoveragePct: totalLines
          ? Math.round((matchedLines / totalLines) * 1000) / 10
          : 0,
        subtitleCoveragePct: evaluated.length
          ? Math.round((taggedSubtitles / evaluated.length) * 1000) / 10
          : 0,
      },
    }
  }, [alignment, dirty, flatLines, lineById, subtitles, unmatchedReasons])

  const activeSub = live.evaluated[selectedIdx] ?? null
  const activeLineRef = activeSub?.lineId
    ? lineById.get(activeSub.lineId) ?? null
    : null

  // Sync quick lockstep editor fields when linked line changes
  useEffect(() => {
    if (activeLineRef) {
      setEditSpeaker(activeLineRef.speaker)
      setEditLine(activeLineRef.line)
    } else {
      setEditSpeaker("")
      setEditLine("")
    }
  }, [activeLineRef?.lineId, activeLineRef?.speaker, activeLineRef?.line])

  // Auto-scroll active linked screenplay line into view (instant scroll avoids jank)
  useEffect(() => {
    if (!activeSub?.lineId) return
    const el = lineRefs.current.get(activeSub.lineId)
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "auto" })
    }
  }, [activeSub?.lineId])

  const selectCue = useCallback(
    (idx: number, seek = true) => {
      if (idx < 0 || idx >= live.evaluated.length) return
      setSelectedIdx(idx)
      if (seek) videoRef.current?.seekToMs(live.evaluated[idx].startMs, false)
    },
    [live.evaluated],
  )

  const assignLine = useCallback(
    (cueIdx: number, lineId: string | null) => {
      setSubtitles((prev) =>
        prev.map((s, i) => (i === cueIdx ? { ...s, lineId } : s)),
      )
      setDirty(true)
    },
    [],
  )

  const shiftActiveLine = useCallback(
    (delta: -1 | 1) => {
      if (!activeSub || flatLines.length === 0) return
      if (!activeSub.lineId) {
        // Pick nearest previous tagged cue's lineId + delta, or first line
        let fallbackOrd = 0
        for (let i = selectedIdx - 1; i >= 0; i--) {
          const lid = live.evaluated[i].lineId
          if (lid && lineById.has(lid)) {
            fallbackOrd = lineById.get(lid)!.orderIndex + (delta > 0 ? 1 : 0)
            break
          }
        }
        const clamped = Math.max(0, Math.min(flatLines.length - 1, fallbackOrd))
        assignLine(selectedIdx, flatLines[clamped].lineId)
        return
      }
      const cur = lineById.get(activeSub.lineId)
      if (!cur) return
      const nextOrd = Math.max(
        0,
        Math.min(flatLines.length - 1, cur.orderIndex + delta),
      )
      assignLine(selectedIdx, flatLines[nextOrd].lineId)
    },
    [activeSub, assignLine, flatLines, lineById, live.evaluated, selectedIdx],
  )

  const handleSplitMultiSpeaker = () => {
    if (!activeSub) return
    const dur = activeSub.endMs - activeSub.startMs
    if (dur < 80) {
      toast.add({
        type: "warning",
        title: "Cue too short to split",
      })
      return
    }
    const playheadMs = videoRef.current?.getCurrentMs() ?? 0
    const splitMs =
      playheadMs > activeSub.startMs + 40 && playheadMs < activeSub.endMs - 40
        ? playheadMs
        : Math.round((activeSub.startMs + activeSub.endMs) / 2)

    const parts = activeSub.text.split(/\s+/)
    let leftText = activeSub.text
    let rightText = activeSub.text
    if (parts.length >= 2) {
      const mid = Math.ceil(parts.length / 2)
      leftText = parts.slice(0, mid).join(" ")
      rightText = parts.slice(mid).join(" ")
    }

    // Automatically point the second half to the next screenplay line!
    let nextLineId: string | null = activeSub.lineId
    if (activeLineRef && activeLineRef.orderIndex + 1 < flatLines.length) {
      nextLineId = flatLines[activeLineRef.orderIndex + 1].lineId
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
          lineId: nextLineId,
        },
      )
      return next.map((item, i) => ({ ...item, index: i + 1 }))
    })
    setDirty(true)
    toast.add({
      type: "info",
      title: `Split cue #${activeSub.index} for two speakers`,
      description: nextLineId
        ? `Second half linked to [${formatLineId(nextLineId)}]`
        : undefined,
    })
  }

  const handleRunAutoMatch = async () => {
    setMatching(true)
    try {
      const res = await api.runAutoMatch(
        ep,
        subtitles.map((s) => ({
          startMs: s.startMs,
          endMs: s.endMs,
          text: s.text,
        })),
      )
      setAlignment(res.alignment)
      setSubtitles(res.alignment.subtitles)
      setDirty(true)
      toast.add({
        type: "success",
        title: "Auto-Match complete (unsaved)",
        description: `Linked ${res.alignment.gate.taggedSubtitles}/${res.alignment.gate.totalSubtitles} cues (${res.alignment.gate.lineCoveragePct}% screenplay lines). Review issues then Save Alignment.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Auto-Match failed",
        description: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setMatching(false)
    }
  }

  const handleSaveAlignment = useCallback(async () => {
    setSaving(true)
    try {
      const res = await api.saveAlignment(
        ep,
        subtitles.map((s) => ({
          startMs: s.startMs,
          endMs: s.endMs,
          text: s.text,
          lineId: s.lineId,
        })),
        unmatchedReasons,
        unmatchedSources,
      )
      setAlignment(res.alignment)
      setSubtitles(res.alignment.subtitles)
      setDirty(false)
      void refreshEpisodes()
      void router.invalidate()
      toast.add({
        type: "success",
        title: `Saved Ep ${ep} alignment & timestamped screenplay`,
        description: `Updated ${res.savedFiles.length} files (SRT parity + script_timestamped.json).`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Save alignment failed",
        description: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setSaving(false)
    }
  }, [ep, refreshEpisodes, router, subtitles, unmatchedReasons, unmatchedSources])

  const handleSetUnmatchedReason = useCallback(
    async (lineIds: string[], reason: UnmatchedReason | null) => {
      if (lineIds.length === 0) return
      // Optimistic local update (UI clicks are always human-audited)
      setUnmatchedReasons((prev) => {
        const next = { ...prev }
        for (const lid of lineIds) {
          if (reason === null) delete next[lid]
          else next[lid] = reason
        }
        return next
      })
      setUnmatchedSources((prev) => {
        const next = { ...prev }
        for (const lid of lineIds) {
          if (reason === null) delete next[lid]
          else next[lid] = "human"
        }
        return next
      })
      try {
        await api.setUnmatchedReason(ep, lineIds, reason, "human")
        void refreshEpisodes()
        toast.add({
          type: "success",
          title:
            reason === null
              ? `Cleared status on ${lineIds.length} line${lineIds.length > 1 ? "s" : ""}`
              : `Marked ${lineIds.length} line${lineIds.length > 1 ? "s" : ""} as ${reason === "unsubtitled" ? "Unsubtitled" : "DVD Cut"}`,
        })
      } catch (err) {
        // Still keep local state and mark dirty so Save Alignment persists it
        setDirty(true)
        toast.add({
          type: "warning",
          title: "Saved locally — click Save Alignment to persist",
          description: err instanceof Error ? err.message : String(err),
        })
      }
    },
    [ep],
  )

  const handleAutoSplitSuggestion = useCallback(
    (sugg: {
      cueIdx: number
      cueNumber: number
      leftText: string
      leftLineId: string
      rightText: string
      rightLineId: string
    }) => {
      setSubtitles((prev) => {
        const target = prev[sugg.cueIdx]
        if (!target) return prev
        const dur = target.endMs - target.startMs
        const ratio =
          sugg.leftText.length /
          Math.max(1, sugg.leftText.length + sugg.rightText.length)
        const midMs = Math.max(
          target.startMs + 40,
          Math.min(target.endMs - 40, target.startMs + Math.round(dur * ratio)),
        )
        const next = [...prev]
        next.splice(
          sugg.cueIdx,
          1,
          {
            ...target,
            endMs: midMs,
            endTime: msToSrtTime(midMs),
            text: sugg.leftText,
            lineId: sugg.leftLineId,
          },
          {
            ...target,
            startMs: midMs,
            startTime: msToSrtTime(midMs),
            text: sugg.rightText,
            lineId: sugg.rightLineId,
          },
        )
        return next.map((item, i) => ({ ...item, index: i + 1 }))
      })
      setDirty(true)
      toast.add({
        type: "success",
        title: `Auto-split cue #${sugg.cueNumber}`,
        description: `${sugg.leftText} [${formatLineId(sugg.leftLineId)}] + ${sugg.rightText} [${formatLineId(sugg.rightLineId)}]`,
      })
    },
    [],
  )

  const handleSaveLockstep = async () => {
    if (!activeLineRef) return
    setSavingLockstep(true)
    try {
      const res = await api.editScriptLockstep(ep, {
        sceneNumber: activeLineRef.sceneNumber,
        perfIndex: activeLineRef.perfIndex,
        dialogPerfIndex: activeLineRef.dialogPerfIndex,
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
      setSavingLockstep(false)
    }
  }

  const jumpNextIssue = useCallback(() => {
    const total = live.evaluated.length
    if (total === 0) return
    for (let offset = 1; offset <= total; offset++) {
      const idx = (selectedIdx + offset) % total
      const s = live.evaluated[idx]
      if (!s.lineId || s.orphan || s.orderViolation || s.lowSim) {
        selectCue(idx)
        return
      }
    }
    toast.add({ type: "success", title: "No remaining alignment issues" })
  }, [live.evaluated, selectCue, selectedIdx])

  const jumpToCutCluster = useCallback(
    (clusterIdx: number, autoPlay = false) => {
      const clusters = live.dvdCutClusters
      if (clusters.length === 0) {
        toast.add({ type: "success", title: "No DVD Cut? lines in this episode" })
        return
      }
      const wrapped =
        ((clusterIdx % clusters.length) + clusters.length) % clusters.length
      const cluster = clusters[wrapped]
      setActiveCutClusterIdx(wrapped)
      setFocusedCutLineId(cluster.firstLineId)
      if (cluster.prevCueIdx !== null) {
        setSelectedIdx(cluster.prevCueIdx)
      }
      if (cluster.gapStartMs !== null) {
        // Seek slightly before the gap so the transition into the cut is audible/visible
        const seekMs = Math.max(0, cluster.gapStartMs - 250)
        videoRef.current?.seekToMs(seekMs, autoPlay)
      }
      requestAnimationFrame(() => {
        const el = lineRefs.current.get(cluster.firstLineId)
        if (el) el.scrollIntoView({ block: "center", behavior: "smooth" })
      })
    },
    [live.dvdCutClusters],
  )

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault()
        void handleSaveAlignment()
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
      } else if (e.key === "[") {
        e.preventDefault()
        shiftActiveLine(-1)
      } else if (e.key === "]") {
        e.preventDefault()
        shiftActiveLine(1)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [handleSaveAlignment, selectCue, selectedIdx, shiftActiveLine])

  const filteredCues = useMemo(() => {
    const q = search.trim().toLowerCase()
    return live.evaluated
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        const isIssue =
          !item.lineId || item.orphan || item.orderViolation || item.lowSim
        if (filter === "issues" && !isIssue) return false
        if (filter === "lowSim" && !item.lowSim) return false
        if (filter === "untagged" && item.lineId !== null) return false
        if (filter === "order" && !item.orderViolation && !item.orphan)
          return false
        if (!q) return true
        return (
          item.text.toLowerCase().includes(q) ||
          (item.lineId ?? "").toLowerCase().includes(q) ||
          (item.speaker ?? "").toLowerCase().includes(q)
        )
      })
  }, [filter, live.evaluated, search])

  const videoCues = useMemo<VideoCue[]>(
    () =>
      live.evaluated.map((s) => ({
        index: s.index,
        startMs: s.startMs,
        endMs: s.endMs,
        text: s.text,
        speaker: s.speaker,
        lineId: s.lineId,
      })),
    [live.evaluated],
  )

  const handleActiveCueChange = useCallback(
    (cueIdx: number | null, isPlaying: boolean) => {
      if (isPlaying && followVideo && cueIdx !== null) {
        setSelectedIdx(cueIdx)
      }
    },
    [followVideo],
  )

  const handleLinkFromScene = useCallback(
    (lid: string) => {
      assignLine(selectedIdx, lid)
    },
    [assignLine, selectedIdx],
  )

  const handleSeekFromScene = useCallback((ms: number) => {
    videoRef.current?.seekToMs(ms, true)
  }, [])

  const issueCount =
    live.stats.orphanCount +
    live.stats.untaggedCount +
    live.stats.orderViolationCount +
    live.stats.lowSimCount

  const primarySaveBtn = (
    <Button
      size="xs"
      variant="default"
      className={cn(rollOpen && "w-full")}
      disabled={saving || subtitles.length === 0}
      onClick={() => void handleSaveAlignment()}
    >
      <Icon icon={FloppyDiskIcon} />
      {saving ? "Saving…" : dirty ? "Save Alignment *" : "Save Alignment"}
    </Button>
  )

  return (
    <div className="flex h-full min-h-0">
      {/* Column 1: Roll (Alignment Cue Queue) */}
      <Roll
        title="Alignment Cues"
        header={
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <RollTitle>Ep {ep} Align</RollTitle>
            <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
              {live.stats.taggedSubtitles}/{live.stats.totalSubtitles}
            </span>
          </div>
        }
        footer={primarySaveBtn}
      >
        <RollMeta>
          <div className="flex items-center justify-between tabular-nums">
            <span>Lines timestamped</span>
            <span className="text-foreground font-medium">
              {live.stats.matchedLines}/{live.stats.totalLines} (
              {live.stats.lineCoveragePct}%)
            </span>
          </div>
          <Progress value={live.stats.lineCoveragePct} />
        </RollMeta>

        <div className="space-y-1.5 border-b p-2">
          <div className="relative">
            <Icon
              icon={Search01Icon}
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter cue, speaker, lineId…"
              className="pl-6"
            />
          </div>
          <div className="grid grid-cols-4">
            {(
              [
                ["all", "All"],
                ["issues", `Iss (${issueCount})`],
                ["lowSim", `Low (${live.stats.lowSimCount})`],
                ["untagged", `Tag (${live.stats.untaggedCount})`],
              ] as const
            ).map(([id, lbl], i) => (
              <Button
                key={id}
                size="xs"
                variant={filter === id ? "secondary" : "outline"}
                className={cn(
                  "relative px-1 text-[10px] tabular-nums focus-visible:z-20",
                  i > 0 && "-ml-px",
                  filter === id && "z-10",
                )}
                onClick={() => setFilter(id)}
              >
                {lbl}
              </Button>
            ))}
          </div>
        </div>

        <div className="p-2">
          {loading ? (
            <div className="text-muted-foreground py-4 text-center text-[11px]">
              Loading alignment…
            </div>
          ) : filteredCues.length === 0 ? (
            <div className="text-muted-foreground py-4 text-center text-[11px]">
              No cues match this filter.
            </div>
          ) : (
            filteredCues.map(({ item, idx }) => {
              const tone =
                item.orphan || item.orderViolation || !item.lineId
                  ? "danger"
                  : item.lowSim
                    ? "warning"
                    : "success"
              const detailText = item.orphan
                ? "ORPHAN"
                : item.orderViolation
                  ? "ORDER"
                  : !item.lineId
                    ? "NONE"
                    : `${Math.round((item.coverage ?? 0) * 100)}%`
              return (
                <RollRow
                  key={`${item.index}-${item.startMs}`}
                  active={idx === selectedIdx}
                  tone={tone}
                  label={item.text}
                  detail={detailText}
                  sublabel={
                    <>
                      <span className="font-mono tabular-nums">
                        #{item.index} · {msToCompactTime(item.startMs)}
                      </span>
                      <span className="truncate font-mono">
                        {item.speaker ? `${item.speaker} ` : ""}
                        {formatLineId(item.lineId)}
                      </span>
                    </>
                  }
                  onClick={() => selectCue(idx)}
                />
              )
            })
          )}
        </div>
      </Roll>

      {/* Column 2: Inspector (Connection Inspector) */}
      <Inspector title={activeSub ? `Cue #${activeSub.index}` : "Connection"}>
        {activeSub ? (
          <>
            <RollSection
              title="SRT Cue"
              action={
                <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
                  {msToCompactTime(activeSub.startMs)} →{" "}
                  {msToCompactTime(activeSub.endMs)}
                </span>
              }
            >
              <textarea
                rows={2}
                value={activeSub.text}
                onChange={(e) => {
                  const val = e.target.value
                  setSubtitles((prev) =>
                    prev.map((s, i) =>
                      i === selectedIdx ? { ...s, text: val } : s,
                    ),
                  )
                  setDirty(true)
                }}
                className="border-control bg-background focus-visible:border-ring focus-visible:ring-ring/50 mt-1 w-full resize-none rounded-none border p-1.5 text-xs outline-none focus-visible:ring-1"
              />
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => videoRef.current?.seekToMs(activeSub.startMs, true)}
                >
                  <Icon icon={PlayIcon} />
                  Play Cue
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  title="Split multi-speaker bleed card into two sequential cues"
                  onClick={handleSplitMultiSpeaker}
                >
                  <Icon icon={Scissor01Icon} />
                  Split Card
                </Button>
              </div>
            </RollSection>

            <RollSection
              title="Connected Screenplay Line"
              action={
                activeSub.lineId ? (
                  <Badge
                    variant={
                      activeSub.orphan || activeSub.orderViolation
                        ? "destructive"
                        : activeSub.lowSim
                          ? "warning"
                          : "success"
                    }
                  >
                    {activeSub.orphan
                      ? "Orphan"
                      : activeSub.orderViolation
                        ? "Order Jump"
                        : `${Math.round((activeSub.coverage ?? 0) * 100)}%`}
                  </Badge>
                ) : (
                  <Badge variant="destructive">Unlinked</Badge>
                )
              }
            >
              {activeLineRef ? (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="bg-foreground/10 px-1.5 py-0.5 text-[11px] font-medium">
                      {activeLineRef.speaker}
                    </span>
                    <span className="text-muted-foreground font-mono text-[10px]">
                      {activeLineRef.lineId}
                    </span>
                  </div>
                  <div className="border-border bg-muted/40 border p-1.5 text-xs leading-relaxed">
                    {activeLineRef.line}
                  </div>
                  <div className="text-muted-foreground text-[10px]">
                    Match text:{" "}
                    <span className="text-foreground/80">
                      {activeLineRef.textToMatch}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-muted-foreground py-2 text-[11px]">
                  {activeSub.orphan
                    ? `Tag [${activeSub.lineId}] does not exist in script_w_id.json.`
                    : "Not connected to a screenplay line. Click any line in the screenplay panel or use Prev/Next below."}
                </div>
              )}

              <div className="mt-2 grid grid-cols-3">
                <Button
                  size="xs"
                  variant="outline"
                  title="Link to previous screenplay line ([)"
                  onClick={() => shiftActiveLine(-1)}
                >
                  <Icon icon={ArrowLeft01Icon} />
                  Prev
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  className="-ml-px"
                  title="Link to next screenplay line (])"
                  onClick={() => shiftActiveLine(1)}
                >
                  Next
                  <Icon icon={ArrowRight01Icon} />
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  className="-ml-px"
                  disabled={!activeSub.lineId}
                  title="Clear tag (non-dialogue / insert lyrics)"
                  onClick={() => assignLine(selectedIdx, null)}
                >
                  <Icon icon={Unlink01Icon} />
                  Unlink
                </Button>
              </div>
            </RollSection>

            {activeLineRef && (
              <SettingsSection title="Quick Lockstep Edit (4 Files)" defaultOpen={false}>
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
                    Screenplay Line
                  </span>
                  <textarea
                    rows={3}
                    value={editLine}
                    onChange={(e) => setEditLine(e.target.value)}
                    className="border-control bg-background focus-visible:border-ring focus-visible:ring-ring/50 w-full resize-y rounded-none border p-1.5 text-xs outline-none focus-visible:ring-1"
                  />
                </label>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={savingLockstep}
                  onClick={() => void handleSaveLockstep()}
                >
                  <Icon icon={FloppyDiskIcon} />
                  {savingLockstep ? "Syncing…" : "Save Lockstep"}
                </Button>
              </SettingsSection>
            )}
          </>
        ) : (
          <div className="text-muted-foreground p-3 text-xs">
            Select a cue to inspect its screenplay connection.
          </div>
        )}
      </Inspector>

      {/* Main Stage: Toolbar + Video + Live Connected Screenplay */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Stage Toolbar (min-h-8, clean spacing at every viewport) */}
        <div className="flex min-h-8 shrink-0 flex-wrap items-center gap-1.5 border-b px-2 py-1">
          <ColumnToggles rollLabel="Cues" inspectorLabel="Connection" />

          <Button
            size="xs"
            variant="outline"
            disabled={matching || subtitles.length === 0}
            title="Run recursive SRT <-> Screenplay auto-matcher in memory"
            onClick={() => void handleRunAutoMatch()}
          >
            <Icon icon={MagicWand01Icon} />
            {matching ? "Matching…" : "Auto-Match"}
          </Button>

          <Button
            size="xs"
            variant="outline"
            disabled={issueCount === 0}
            onClick={jumpNextIssue}
          >
            Next Issue
          </Button>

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
              variant={showVideo ? "secondary" : "outline"}
              onClick={() => setShowVideo(!showVideo)}
            >
              <Icon icon={Video01Icon} />
              Video
            </Button>
            {!rollOpen && primarySaveBtn}
          </div>
        </div>

        {/* 6-Check Verification Gate Strip */}
        <div className="bg-muted/30 flex min-h-7 shrink-0 flex-wrap items-center gap-1 border-b px-2 py-1">
          <span className="text-muted-foreground mr-1 text-[10px] font-medium tracking-wide uppercase">
            Gate
          </span>
          <GatePill
            label="Schema"
            ok={live.stats.schemaOk}
            title="All scenes/scene_*.json pass JSON schema validation"
          />
          <GatePill
            label={`Orphans ${live.stats.orphanCount}`}
            ok={live.stats.orphanCount === 0}
            onClick={() => setFilter("order")}
          />
          <GatePill
            label={`Untagged ${live.stats.untaggedCount}`}
            ok={live.stats.untaggedCount === 0}
            onClick={() => setFilter("untagged")}
          />
          <GatePill
            label={`Order ${live.stats.orderViolationCount}`}
            ok={live.stats.orderViolationCount === 0}
            onClick={() => setFilter("order")}
          />
          <GatePill
            label={`Low ${live.stats.lowSimCount}`}
            ok={live.stats.lowSimCount === 0}
            warn
            onClick={() => setFilter("lowSim")}
          />
          <GatePill
            label={`DVD Cut? ${live.stats.dvdCutLineCount}${live.stats.isolatedCutCount > 0 ? ` (${live.stats.isolatedCutCount}×1)` : ""}`}
            ok={live.stats.dvdCutLineCount === 0}
            warn
            title="Sandwiched unmatched screenplay lines (isolated 1-line cuts in parentheses are highest-risk for OCR drops or merged turns). Click to toggle DVD Cut filter."
            onClick={() => {
              const next = !onlyDvdCuts
              setOnlyDvdCuts(next)
              if (next && live.dvdCutClusters.length > 0) {
                jumpToCutCluster(0, false)
              }
            }}
          />
          <GatePill
            label="Parity"
            ok={live.stats.srtParity}
            title="Stripped matched SRT matches episodes/<ep>/subtitles.srt byte-for-byte"
          />
          <div className="relative ml-auto w-40 sm:w-52">
            <Icon
              icon={Search01Icon}
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
            />
            <Input
              value={scriptSearch}
              onChange={(e) => setScriptSearch(e.target.value)}
              placeholder="Search screenplay…"
              className="h-5 pl-6 text-[11px]"
            />
          </div>
        </div>

        {/* Compact Video Monitor */}
        {showVideo && (
          <VideoStage
            ref={videoRef}
            episode={episodeMeta}
            compact
            cues={videoCues}
            captionText={activeSub?.text ?? ""}
            captionSpeaker={activeSub?.speaker}
            captionLineId={activeSub?.lineId}
            onActiveCueIndexChange={handleActiveCueChange}
          />
        )}

        {/* Connected Screenplay Section Header */}
        <div className="flex min-h-7 shrink-0 flex-wrap items-center justify-between gap-2 border-b px-2.5 py-1">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
              Connected Screenplay · Bind Cue #{activeSub?.index ?? "—"}
            </span>
            {live.dvdCutClusters.length > 0 && (
              <div className="flex items-center gap-1">
                <Button
                  size="xs"
                  variant={onlyDvdCuts ? "secondary" : "outline"}
                  className="h-5 px-1.5 text-[10px]"
                  title="Show only DVD Cut? clusters with 1 line of context above & below"
                  onClick={() => setOnlyDvdCuts(!onlyDvdCuts)}
                >
                  {onlyDvdCuts ? "Showing Cuts" : "Filter Cuts"} (
                  {live.dvdCutClusters.length})
                </Button>
                <div className="inline-flex">
                  <Button
                    size="xs"
                    variant="outline"
                    className="h-5 px-1 text-[10px]"
                    title="Jump to previous DVD Cut? cluster & seek video to its gap"
                    onClick={() => jumpToCutCluster(activeCutClusterIdx - 1, false)}
                  >
                    <Icon icon={ArrowLeft01Icon} className="size-2.5" />
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    className="-ml-px h-5 px-1.5 font-mono text-[10px] tabular-nums"
                    title="Jump to next DVD Cut? cluster & seek video to its gap"
                    onClick={() => jumpToCutCluster(activeCutClusterIdx + 1, false)}
                  >
                    Cut {Math.min(activeCutClusterIdx + 1, live.dvdCutClusters.length)}/
                    {live.dvdCutClusters.length}
                    <Icon icon={ArrowRight01Icon} className="size-2.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
          <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
            {live.stats.matchedLines}/{live.stats.totalLines} lines timestamped
          </span>
        </div>

        {/* Visual DVD Cut? Minimap Strip */}
        {live.dvdCutClusters.length > 0 && live.stats.totalLines > 0 && (
          <div className="bg-muted/20 flex h-6 shrink-0 items-center gap-2 border-b px-2.5">
            <span className="text-muted-foreground shrink-0 font-mono text-[9px] uppercase">
              Cuts Map
            </span>
            <div className="bg-muted relative h-2.5 flex-1 border border-border">
              {live.dvdCutClusters.map((c, idx) => {
                const leftPct = (c.startOrd / live.stats.totalLines) * 100
                const widthPct = Math.max(
                  0.8,
                  ((c.endOrd - c.startOrd + 1) / live.stats.totalLines) * 100,
                )
                const isSelected = idx === activeCutClusterIdx && focusedCutLineId === c.firstLineId
                const gapSec =
                  c.gapMs !== null ? ` · gap +${(c.gapMs / 1000).toFixed(1)}s` : ""
                return (
                  <button
                    key={c.id}
                    type="button"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    title={`S${c.sceneNumber} (${c.lineIds.length}L${c.isIsolated ? ", 1-line suspect" : ""})${gapSec}\n${c.previewText}`}
                    onClick={() => jumpToCutCluster(idx, false)}
                    className={cn(
                      "absolute top-0 bottom-0 cursor-pointer transition-opacity hover:opacity-100",
                      c.isIsolated
                        ? "bg-destructive/85"
                        : "bg-warning/85",
                      isSelected && "ring-1 ring-foreground z-10 opacity-100",
                    )}
                  />
                )
              })}
            </div>
            <div className="text-muted-foreground hidden shrink-0 items-center gap-2 font-mono text-[9px] sm:flex">
              <span className="inline-flex items-center gap-1">
                <span className="bg-destructive/85 inline-block size-2" />
                1-line ({live.stats.isolatedCutCount})
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="bg-warning/85 inline-block size-2" />
                block ({live.dvdCutClusters.length - live.stats.isolatedCutCount})
              </span>
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
          {alignment?.script.scenes.map((scene) => (
            <AlignSceneBlock
              key={scene.sceneNumber}
              scene={scene}
              scriptSearch={scriptSearch}
              onlyDvdCuts={onlyDvdCuts}
              dvdCutByLine={live.dvdCutByLine}
              dvdCutContextLineIds={live.dvdCutContextLineIds}
              splitSuggestions={live.splitSuggestions}
              unmatchedReasons={unmatchedReasons}
              unmatchedSources={unmatchedSources}
              focusedCutLineId={focusedCutLineId}
              activeLineId={activeSub?.lineId ?? null}
              activeCueNumber={activeSub?.index ?? null}
              lineTimestamps={live.lineTimestamps}
              lineById={lineById}
              minOrd={live.minOrd}
              maxMatchedOrd={live.maxMatchedOrd}
              lineRefs={lineRefs}
              onLink={handleLinkFromScene}
              onSeek={handleSeekFromScene}
              onSelectCue={selectCue}
              onSetUnmatchedReason={handleSetUnmatchedReason}
              onAutoSplit={handleAutoSplitSuggestion}
            />
          ))}
        </div>
      </main>
    </div>
  )
}

function GatePill({
  label,
  ok,
  warn = false,
  title,
  onClick,
}: {
  label: string
  ok: boolean
  warn?: boolean
  title?: string
  onClick?: () => void
}) {
  const variant = ok ? "success" : warn ? "warning" : "destructive"
  if (!onClick) {
    return (
      <Badge variant={variant} title={title} className="tabular-nums">
        <Icon icon={ok ? CheckmarkCircle02Icon : Alert02Icon} />
        {label}
      </Badge>
    )
  }
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      <Badge variant={variant} className="tabular-nums">
        <Icon icon={ok ? CheckmarkCircle02Icon : Alert02Icon} />
        {label}
      </Badge>
    </button>
  )
}

const AlignSceneBlock = memo(function AlignSceneBlock({
  scene,
  scriptSearch,
  onlyDvdCuts,
  dvdCutByLine,
  dvdCutContextLineIds,
  splitSuggestions,
  unmatchedReasons,
  unmatchedSources,
  focusedCutLineId,
  activeLineId,
  activeCueNumber,
  lineTimestamps,
  lineById,
  minOrd,
  maxMatchedOrd,
  lineRefs,
  onLink,
  onSeek,
  onSelectCue,
  onSetUnmatchedReason,
  onAutoSplit,
}: {
  scene: EnrichedScene
  scriptSearch: string
  onlyDvdCuts: boolean
  dvdCutByLine: Map<
    string,
    {
      id: number
      firstLineId: string
      lineIds: string[]
      isIsolated: boolean
      gapStartMs: number | null
      gapEndMs: number | null
      gapMs: number | null
    }
  >
  dvdCutContextLineIds: Set<string>
  splitSuggestions: Map<
    string,
    {
      cueIdx: number
      cueNumber: number
      leftText: string
      leftLineId: string
      rightText: string
      rightLineId: string
    }
  >
  unmatchedReasons: Record<string, UnmatchedReason>
  unmatchedSources: Record<string, UnmatchedSource>
  focusedCutLineId: string | null
  activeLineId: string | null
  activeCueNumber: number | null
  lineTimestamps: Map<
    string,
    { startMs: number; endMs: number; subs: AlignedSubtitle[] }
  >
  lineById: Map<string, FlatLineRef>
  minOrd: number
  maxMatchedOrd: number
  lineRefs: React.MutableRefObject<Map<string, HTMLDivElement>>
  onLink: (lineId: string) => void
  onSeek: (ms: number) => void
  onSelectCue: (cueIdx: number) => void
  onSetUnmatchedReason: (
    lineIds: string[],
    reason: UnmatchedReason | null,
  ) => void
  onAutoSplit: (sugg: {
    cueIdx: number
    cueNumber: number
    leftText: string
    leftLineId: string
    rightText: string
    rightLineId: string
  }) => void
}) {
  const q = scriptSearch.trim().toLowerCase()
  const perfs = scene.performances ?? []

  if (scene.type === "cutscene") {
    if (onlyDvdCuts) return null
    if (q && !scene.rawDescription.toLowerCase().includes(q)) return null
    return (
      <div className="border-border bg-muted/40 mb-2 border px-2.5 py-1.5 text-xs">
        <span className="text-muted-foreground mr-2 font-mono text-[10px]">
          S{scene.sceneNumber}
        </span>
        <span className="font-medium">{scene.rawDescription}</span>
      </div>
    )
  }

  // Count DVD Cut? lines in this scene; hide entire scene when filtering cuts if none present
  let sceneCutCount = 0
  let sceneHasContext = false
  for (const perf of perfs) {
    if (perf.type !== "dialog") continue
    for (const dp of perf.performances) {
      if (dp.type === "line") {
        if (dvdCutByLine.has(dp.lineId)) sceneCutCount++
        if (dvdCutContextLineIds.has(dp.lineId)) sceneHasContext = true
      }
    }
  }
  if (onlyDvdCuts && !sceneHasContext) return null

  return (
    <section
      className="mb-4"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 240px" }}
    >
      <div className="bg-background sticky top-0 z-10 mb-1 flex items-center justify-between border-b py-1">
        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="text-muted-foreground font-mono text-[10px]">
            S{scene.sceneNumber}
          </span>
          <span>{scene.rawDescription}</span>
          {sceneCutCount > 0 && (
            <Badge variant="warning" className="tabular-nums">
              {sceneCutCount} cut{sceneCutCount > 1 ? "s" : ""}
            </Badge>
          )}
        </div>
        <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
          {scene.totalLines} lines
        </span>
      </div>

      <div className="flex flex-col">
        {perfs.map((perf) => {
          if (perf.type === "action") {
            if (onlyDvdCuts) return null
            if (q && !perf.description.toLowerCase().includes(q)) return null
            return (
              <div
                key={`a-${perf.perfIndex}`}
                className="text-muted-foreground py-1 pl-2 text-[11px] italic"
              >
                （{perf.description}）
              </div>
            )
          }

          return (
            <div key={`d-${perf.perfIndex}`} className="flex flex-col">
              {perf.performances.map((dp) => {
                if (dp.type === "speaker-action") {
                  if (q || onlyDvdCuts) return null
                  return (
                    <div
                      key={`sa-${dp.dialogPerfIndex}`}
                      className="text-muted-foreground py-0.5 pl-4 text-[11px]"
                    >
                      {perf.speaker}：（{dp.description}）
                    </div>
                  )
                }
                if (dp.type === "reaction") {
                  if (q || onlyDvdCuts) return null
                  return (
                    <div
                      key={`r-${dp.dialogPerfIndex}`}
                      className="text-muted-foreground py-0.5 pl-4 text-[11px]"
                    >
                      〔{dp.reactor}：{dp.description}〕
                    </div>
                  )
                }

                const linePerf = dp as DialogLinePerformance
                if (onlyDvdCuts && !dvdCutContextLineIds.has(linePerf.lineId)) {
                  return null
                }
                if (
                  q &&
                  !linePerf.line.toLowerCase().includes(q) &&
                  !perf.speaker.toLowerCase().includes(q) &&
                  !linePerf.lineId.toLowerCase().includes(q)
                ) {
                  return null
                }

                const ts = lineTimestamps.get(linePerf.lineId)
                const isActive = linePerf.lineId === activeLineId
                const isFocusedCut = linePerf.lineId === focusedCutLineId
                const ord = lineById.get(linePerf.lineId)?.orderIndex ?? -1
                const savedReason = !ts ? unmatchedReasons[linePerf.lineId] ?? null : null
                const savedSource = savedReason
                  ? unmatchedSources[linePerf.lineId] ?? "human"
                  : null
                const cutCluster = !savedReason ? dvdCutByLine.get(linePerf.lineId) : undefined
                const sandwiched =
                  !savedReason &&
                  (Boolean(cutCluster) ||
                    (!ts && minOrd !== -1 && ord > minOrd && ord < maxMatchedOrd))

                return (
                  <div
                    key={linePerf.lineId}
                    ref={(el) => {
                      if (el) lineRefs.current.set(linePerf.lineId, el)
                      else lineRefs.current.delete(linePerf.lineId)
                    }}
                    className={cn(
                      "group relative -mt-px flex items-start gap-2 border px-2 py-1.5 text-xs first:mt-0",
                      isActive
                        ? "border-foreground bg-foreground/10 z-10"
                        : isFocusedCut
                          ? "border-warning bg-warning/10 z-10"
                          : sandwiched
                            ? cutCluster?.isIsolated
                              ? "border-destructive/40 bg-destructive/5 hover:bg-destructive/10"
                              : "border-warning/40 bg-warning/5 hover:bg-warning/10"
                            : "border-border bg-background hover:bg-muted/50",
                    )}
                  >
                    {/* Timestamp column */}
                    <div className="flex w-28 shrink-0 flex-col items-start gap-1 pt-0.5">
                      {ts ? (
                        <button
                          type="button"
                          onClick={() => onSeek(ts.startMs)}
                          title="Play video at this line's timestamp"
                          className="border-control bg-background hover:border-foreground hover:bg-muted inline-flex h-5 items-center gap-1 border px-1 font-mono text-[10px] tabular-nums"
                        >
                          <Icon icon={PlayIcon} className="size-2.5" />
                          {msToCompactTime(ts.startMs)}
                        </button>
                      ) : savedReason ? (
                        <div className="inline-flex flex-wrap items-center gap-1">
                          <Badge
                            variant={savedSource === "ai" ? "secondary" : "outline"}
                            title={
                              savedSource === "ai"
                                ? `AI-audited (${savedReason === "unsubtitled" ? "spoken in audio, no subtitle" : "cut from CCTV broadcast"}) — click ✓ to confirm as human-audited`
                                : savedReason === "unsubtitled"
                                  ? "Human-audited: spoken in video audio, no hardcoded CCTV subtitle"
                                  : "Human-audited: cut from CCTV broadcast (DVD-exclusive)"
                            }
                          >
                            {savedSource === "ai" ? "AI · " : ""}
                            {savedReason === "unsubtitled" ? "Unsubtitled" : "DVD Cut"}
                          </Badge>
                          {savedSource === "ai" && (
                            <button
                              type="button"
                              title="Confirm AI tag as human-audited"
                              onClick={() =>
                                onSetUnmatchedReason([linePerf.lineId], savedReason)
                              }
                              className="text-success hover:text-foreground cursor-pointer px-0.5 font-mono text-[10px] font-bold"
                            >
                              ✓
                            </button>
                          )}
                          <button
                            type="button"
                            title="Clear status tag"
                            onClick={() =>
                              onSetUnmatchedReason([linePerf.lineId], null)
                            }
                            className="text-muted-foreground hover:text-foreground cursor-pointer px-0.5 font-mono text-[10px]"
                          >
                            ×
                          </button>
                        </div>
                      ) : sandwiched ? (
                        <>
                          <Badge
                            variant={cutCluster?.isIsolated ? "destructive" : "warning"}
                            title={
                              cutCluster?.isIsolated
                                ? "Isolated 1-line unmatched entry — high risk for OCR drop, merged turn, or over-fragmented line"
                                : `Multi-line unmatched block (${cutCluster?.lineIds.length ?? "?"} lines) — likely DVD cut`
                            }
                          >
                            {cutCluster?.isIsolated ? "1-Line Cut?" : "DVD Cut?"}
                          </Badge>
                          {cutCluster?.gapStartMs !== null &&
                            cutCluster?.gapStartMs !== undefined &&
                            cutCluster.firstLineId === linePerf.lineId && (
                              <button
                                type="button"
                                onClick={() =>
                                  onSeek(Math.max(0, cutCluster.gapStartMs! - 250))
                                }
                                title="Play the exact video gap around this unmatched line"
                                className="border-control bg-background hover:border-foreground hover:bg-muted inline-flex h-4 items-center gap-1 border px-1 font-mono text-[9px] tabular-nums"
                              >
                                <Icon icon={PlayIcon} className="size-2" />
                                {msToCompactTime(cutCluster.gapStartMs)}
                                {cutCluster.gapMs !== null && (
                                  <span className="text-muted-foreground">
                                    +{(cutCluster.gapMs / 1000).toFixed(1)}s
                                  </span>
                                )}
                              </button>
                            )}
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {splitSuggestions.has(linePerf.lineId) && (
                              <button
                                type="button"
                                title={`Auto-split combined cue #${splitSuggestions.get(linePerf.lineId)!.cueNumber} into "${splitSuggestions.get(linePerf.lineId)!.leftText}" + "${splitSuggestions.get(linePerf.lineId)!.rightText}"`}
                                onClick={() =>
                                  onAutoSplit(
                                    splitSuggestions.get(linePerf.lineId)!,
                                  )
                                }
                                className="border-foreground bg-foreground text-background hover:opacity-90 inline-flex cursor-pointer items-center gap-0.5 border px-1 py-0 text-[9px] font-medium"
                              >
                                <Icon icon={Scissor01Icon} className="size-2.5" />
                                Split #{splitSuggestions.get(linePerf.lineId)!.cueNumber}
                              </button>
                            )}
                            <button
                              type="button"
                              title="Mark as spoken in audio but unsubtitled by CCTV"
                              onClick={() =>
                                onSetUnmatchedReason(
                                  [linePerf.lineId],
                                  "unsubtitled",
                                )
                              }
                              className="border-control bg-background text-muted-foreground hover:border-foreground hover:text-foreground cursor-pointer border px-1 py-0 text-[9px]"
                            >
                              Unsubtitled
                            </button>
                            <button
                              type="button"
                              title={
                                cutCluster &&
                                cutCluster.lineIds.length > 1 &&
                                cutCluster.firstLineId === linePerf.lineId
                                  ? `Mark all ${cutCluster.lineIds.length} lines in this block as verified DVD Cut`
                                  : "Mark as verified DVD Cut"
                              }
                              onClick={() =>
                                onSetUnmatchedReason(
                                  cutCluster &&
                                    cutCluster.lineIds.length > 1 &&
                                    cutCluster.firstLineId === linePerf.lineId
                                    ? cutCluster.lineIds
                                    : [linePerf.lineId],
                                  "dvd_cut",
                                )
                              }
                              className="border-control bg-background text-muted-foreground hover:border-foreground hover:text-foreground cursor-pointer border px-1 py-0 text-[9px]"
                            >
                              {cutCluster &&
                              cutCluster.lineIds.length > 1 &&
                              cutCluster.firstLineId === linePerf.lineId
                                ? `DVD Cut (${cutCluster.lineIds.length}L)`
                                : "DVD Cut"}
                            </button>
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground font-mono text-[10px]">
                          unmatched
                        </span>
                      )}
                    </div>

                    {/* Speaker + Line + Linked SRT chips */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5">
                        <span className="font-semibold">{perf.speaker}：</span>
                        <span className="leading-relaxed">{linePerf.line}</span>
                        <span className="text-muted-foreground font-mono text-[10px]">
                          [{formatLineId(linePerf.lineId)}]
                        </span>
                      </div>

                      {ts && ts.subs.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {ts.subs.map((sub) => (
                            <button
                              key={sub.index}
                              type="button"
                              onClick={() => onSelectCue(sub.index - 1)}
                              className={cn(
                                "border-control bg-muted/60 hover:border-foreground inline-flex items-center gap-1 border px-1.5 py-0.5 text-[10px]",
                                sub.lowSim && "border-warning text-warning",
                              )}
                            >
                              <span className="font-mono tabular-nums">
                                #{sub.index}
                              </span>
                              <span className="max-w-[200px] truncate">
                                {sub.text}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* One-click Link button */}
                    {activeCueNumber !== null && (
                      <Button
                        size="xs"
                        variant={isActive ? "secondary" : "outline"}
                        className="shrink-0"
                        onClick={() => onLink(linePerf.lineId)}
                      >
                        <Icon icon={Link01Icon} />
                        {isActive ? `Linked #${activeCueNumber}` : `Link #${activeCueNumber}`}
                      </Button>
                    )}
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
