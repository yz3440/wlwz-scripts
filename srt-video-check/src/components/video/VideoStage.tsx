import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import {
  ArrowLeft01Icon,
  ArrowLeftDoubleIcon,
  ArrowRight01Icon,
  ArrowRightDoubleIcon,
  PauseIcon,
  PlayIcon,
  ViewIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons"
import type { EpisodeSummary } from "@/types/studio"
import { Icon } from "@/components/shell/Icon"
import { Button } from "@/components/ui/button"
import { FRAME_MS, msToFrame, msToSrtTime } from "@/lib/time"
import { cn } from "@/lib/utils"

export interface VideoCue {
  startMs: number
  endMs: number
  text: string
  index?: number
  speaker?: string | null
  lineId?: string | null
}

export interface VideoStageHandle {
  seekToMs: (ms: number, autoPlay?: boolean) => void
  togglePlay: () => void
  stepFrames: (delta: number) => void
  getCurrentMs: () => number
  isPlaying: () => boolean
}

const SPEEDS = [0.75, 1, 1.25, 1.5] as const

/**
 * O(log N) lookup of the cue active at `ms` (using half-open [startMs, endMs)
 * preference so back-to-back cues switch on the exact first frame of the next cue).
 */
export function findCueIndexAtMs(cues: readonly VideoCue[], ms: number): number | null {
  const n = cues.length
  if (n === 0) return null
  let lo = 0
  let hi = n - 1
  let candidate = -1
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1
    if (cues[mid].startMs <= ms) {
      candidate = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  if (candidate >= 0 && ms < cues[candidate].endMs) {
    return candidate
  }
  // Exact endMs boundary when there is a gap before the next cue
  if (
    candidate >= 0 &&
    ms === cues[candidate].endMs &&
    (candidate + 1 >= n || cues[candidate + 1].startMs > ms)
  ) {
    return candidate
  }
  return null
}

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    cb: (now: DOMHighResTimeStamp, metadata: { mediaTime: number }) => void,
  ) => number
  cancelVideoFrameCallback?: (handle: number) => void
}

export const VideoStage = forwardRef<
  VideoStageHandle,
  {
    episode: EpisodeSummary | null
    /** Sorted subtitle cues for frame-exact live playback tracking. */
    cues?: readonly VideoCue[]
    /** Fallback caption shown when paused and no cue covers the current playhead. */
    captionText?: string
    captionSpeaker?: string | null
    captionLineId?: string | null
    compact?: boolean
    /** Fires ONLY when the active cue index at the presented video frame changes. */
    onActiveCueIndexChange?: (cueIndex: number | null, isPlaying: boolean) => void
    onPlayingChange?: (playing: boolean) => void
    extraControls?: React.ReactNode
  }
>(function VideoStage(
  {
    episode,
    cues,
    captionText,
    captionSpeaker,
    captionLineId,
    compact = false,
    onActiveCueIndexChange,
    onPlayingChange,
    extraControls,
  },
  ref,
) {
  const videoRef = useRef<VideoWithRVFC>(null)
  const timecodeRef = useRef<HTMLSpanElement>(null)
  const frameRef = useRef<HTMLSpanElement>(null)
  const scrubRef = useRef<HTMLInputElement>(null)

  const pendingSeekRef = useRef<{ ms: number; autoPlay: boolean } | null>(null)
  const latestMsRef = useRef(0)
  const scrubbingRef = useRef(false)
  const playingRef = useRef(false)
  const lastCueIdxRef = useRef<number | null>(null)

  const cuesRef = useRef<readonly VideoCue[]>(cues ?? [])
  cuesRef.current = cues ?? []
  const onActiveCueRef = useRef(onActiveCueIndexChange)
  onActiveCueRef.current = onActiveCueIndexChange
  const onPlayingRef = useRef(onPlayingChange)
  onPlayingRef.current = onPlayingChange

  const [playing, setPlaying] = useState(false)
  const [durationMs, setDurationMs] = useState(0)
  const [liveCueIdx, setLiveCueIdx] = useState<number | null>(null)
  const [showBbox, setShowBbox] = useState(true)
  const [showMask, setShowMask] = useState(false)
  const [showOverlaySub, setShowOverlaySub] = useState(false)
  const [speed, setSpeed] = useState<number>(1)

  // Imperatively paint timecode + frame + scrubber with ZERO React re-renders,
  // and only notify React when the active subtitle cue actually transitions.
  const applyTimeMs = useCallback((ms: number, forceCueCheck = false) => {
    const clamped = Math.max(0, Math.round(ms))
    latestMsRef.current = clamped

    if (timecodeRef.current) {
      timecodeRef.current.textContent = msToSrtTime(clamped)
    }
    if (frameRef.current) {
      frameRef.current.textContent = `f${msToFrame(clamped)}`
    }
    if (scrubRef.current && !scrubbingRef.current) {
      scrubRef.current.value = String(clamped)
    }

    const activeIdx = findCueIndexAtMs(cuesRef.current, clamped)
    if (forceCueCheck || activeIdx !== lastCueIdxRef.current) {
      lastCueIdxRef.current = activeIdx
      setLiveCueIdx(activeIdx)
      onActiveCueRef.current?.(activeIdx, playingRef.current)
    }
  }, [])

  // Re-evaluate live cue when cues list changes (e.g., edit/switch source)
  useEffect(() => {
    applyTimeMs(latestMsRef.current, true)
  }, [cues, applyTimeMs])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.playbackRate = speed
  }, [speed])

  // Frame-exact playback sync: requestVideoFrameCallback locks subtitle & timecode
  // updates to the exact `metadata.mediaTime` of each video frame painted on screen
  // (0-frame lag), with requestAnimationFrame fallback.
  useEffect(() => {
    const v = videoRef.current
    if (!v || !playing) return

    let cancelled = false
    let vfcId: number | null = null
    let rafId: number | null = null

    if (typeof v.requestVideoFrameCallback === "function") {
      const onFrame = (_now: DOMHighResTimeStamp, meta: { mediaTime: number }) => {
        if (cancelled) return
        applyTimeMs(meta.mediaTime * 1000)
        vfcId = v.requestVideoFrameCallback!(onFrame)
      }
      vfcId = v.requestVideoFrameCallback(onFrame)
    } else {
      const onRaf = () => {
        if (cancelled) return
        applyTimeMs(v.currentTime * 1000)
        rafId = requestAnimationFrame(onRaf)
      }
      rafId = requestAnimationFrame(onRaf)
    }

    return () => {
      cancelled = true
      if (vfcId !== null && typeof v.cancelVideoFrameCallback === "function") {
        v.cancelVideoFrameCallback(vfcId)
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
      }
    }
  }, [playing, episode?.video_url, applyTimeMs])

  // Explicitly tear down the <video> stream on unmount or episode switch so
  // Chrome releases its Range HTTP socket immediately during SPA navigation.
  useEffect(() => {
    const v = videoRef.current
    lastCueIdxRef.current = null
    setLiveCueIdx(null)
    setPlaying(false)
    playingRef.current = false
    return () => {
      if (v) {
        v.pause()
        v.removeAttribute("src")
        v.load()
      }
    }
  }, [episode?.video_url])

  const seekToMs = useCallback(
    (ms: number, autoPlay = false) => {
      const clamped = Math.max(0, Math.round(ms))
      const v = videoRef.current
      if (!v || v.readyState < 1) {
        pendingSeekRef.current = { ms: clamped, autoPlay }
        applyTimeMs(clamped, true)
        return
      }
      pendingSeekRef.current = null
      const sec = clamped / 1000
      v.currentTime = Number.isFinite(v.duration)
        ? Math.min(sec, v.duration)
        : sec
      applyTimeMs(clamped, true)
      if (autoPlay) {
        void v.play().catch(() => {})
      }
    },
    [applyTimeMs],
  )

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) void v.play().catch(() => {})
    else v.pause()
  }, [])

  const stepFrames = useCallback(
    (delta: number) => {
      const v = videoRef.current
      if (!v) return
      v.pause()
      const baseMs = Math.round(v.currentTime * 1000)
      const next = Math.max(0, baseMs + delta * FRAME_MS)
      seekToMs(next, false)
    },
    [seekToMs],
  )

  useImperativeHandle(
    ref,
    () => ({
      seekToMs,
      togglePlay,
      stepFrames,
      getCurrentMs: () =>
        videoRef.current
          ? Math.round(videoRef.current.currentTime * 1000)
          : latestMsRef.current,
      isPlaying: () => playingRef.current,
    }),
    [seekToMs, togglePlay, stepFrames],
  )

  const liveCue =
    cues && liveCueIdx !== null && liveCueIdx >= 0 && liveCueIdx < cues.length
      ? cues[liveCueIdx]
      : null

  // While playing, ALWAYS show the frame-exact live cue (blank between cues so
  // gaps match the hardcoded CCTV frame). While paused, prefer live cue at the
  // current frame and fall back to the selected/inspected cue if provided.
  const displayText = playing
    ? liveCue?.text ?? ""
    : liveCue?.text ?? captionText ?? ""
  const displaySpeaker = playing
    ? liveCue?.speaker ?? null
    : liveCue?.speaker ?? captionSpeaker ?? null
  const displayLineId = playing
    ? liveCue?.lineId ?? null
    : liveCue?.lineId ?? captionLineId ?? null
  const displayCueNumber = liveCue?.index ?? null

  const bbox = episode?.subtitle_boundingbox
  const vidW = episode?.width || 600
  const vidH = episode?.height || 480

  const bboxPct = bbox
    ? {
        left: `${(bbox.x / vidW) * 100}%`,
        top: `${(bbox.y / vidH) * 100}%`,
        width: `${(bbox.w / vidW) * 100}%`,
        height: `${(bbox.h / vidH) * 100}%`,
      }
    : null

  return (
    <div className="bg-background flex flex-col border-b">
      {/* Broadcast Frame Viewport */}
      <div
        className={cn(
          "relative flex w-full items-center justify-center overflow-hidden bg-black",
          compact ? "h-52 sm:h-60" : "h-64 sm:h-[340px] lg:h-[400px]",
        )}
      >
        {episode?.has_video ? (
          <div className="relative flex h-full max-w-full items-center justify-center">
            <div
              className="relative h-full"
              style={{ aspectRatio: `${vidW} / ${vidH}` }}
            >
              <video
                ref={videoRef}
                key={episode.video_url}
                src={episode.video_url}
                preload="auto"
                playsInline
                onClick={togglePlay}
                onPlay={() => {
                  playingRef.current = true
                  setPlaying(true)
                  onPlayingRef.current?.(true)
                }}
                onPause={() => {
                  playingRef.current = false
                  setPlaying(false)
                  onPlayingRef.current?.(false)
                  if (videoRef.current) {
                    applyTimeMs(videoRef.current.currentTime * 1000, true)
                  }
                }}
                onEnded={() => {
                  playingRef.current = false
                  setPlaying(false)
                  onPlayingRef.current?.(false)
                }}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget
                  const dur = v.duration
                  setDurationMs(Number.isFinite(dur) ? Math.round(dur * 1000) : 0)
                  v.playbackRate = speed
                  if (pendingSeekRef.current) {
                    const { ms, autoPlay } = pendingSeekRef.current
                    pendingSeekRef.current = null
                    const sec = ms / 1000
                    v.currentTime = Number.isFinite(dur) ? Math.min(sec, dur) : sec
                    applyTimeMs(ms, true)
                    if (autoPlay) void v.play().catch(() => {})
                  } else {
                    applyTimeMs(v.currentTime * 1000, true)
                  }
                }}
                onSeeked={(e) => {
                  applyTimeMs(e.currentTarget.currentTime * 1000, true)
                }}
                className="h-full w-full cursor-pointer object-contain transform-gpu"
              />

              {/* Optional non-subtitle mask */}
              {showMask && bboxPct && (
                <div className="pointer-events-none absolute inset-0">
                  <div
                    className="absolute inset-x-0 top-0 bg-black/60"
                    style={{ height: bboxPct.top }}
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 bg-black/60"
                    style={{
                      top: `calc(${bboxPct.top} + ${bboxPct.height})`,
                    }}
                  />
                </div>
              )}

              {/* Optional live clean-SRT overlay right above hardcoded CCTV subtitle */}
              {showOverlaySub && displayText && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-2 flex justify-center"
                  style={{
                    bottom: bbox ? `${((vidH - bbox.y) / vidH) * 100 + 2}%` : "16%",
                  }}
                >
                  <span className="bg-black/80 px-2 py-0.5 text-center text-xs font-medium text-white shadow-sm">
                    {displaySpeaker ? `${displaySpeaker}：` : ""}
                    {displayText}
                  </span>
                </div>
              )}

              {/* Responsive OCR Bounding Box */}
              {showBbox && bboxPct && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute border border-overlay-bbox"
                  style={bboxPct}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="text-muted-foreground text-xs">
            No local video file found for this episode.
          </div>
        )}
      </div>

      {/* Active Broadcast Subtitle Strip (frame-exact live sync) */}
      <div className="bg-muted/50 flex min-h-8 items-center justify-between gap-2 border-t px-2.5 py-1">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {displayCueNumber !== null && (
            <span className="text-muted-foreground shrink-0 font-mono text-[10px] tabular-nums">
              #{displayCueNumber}
            </span>
          )}
          {displaySpeaker && (
            <span className="bg-foreground/10 text-foreground shrink-0 px-1.5 py-0.5 text-[10px] font-medium">
              {displaySpeaker}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-xs font-medium">
            {displayText || (
              <span className="text-muted-foreground font-normal">
                {playing ? "—" : "No active subtitle at playhead"}
              </span>
            )}
          </span>
        </div>
        {displayLineId && (
          <span className="text-muted-foreground shrink-0 font-mono text-[10px] tabular-nums">
            [{displayLineId}]
          </span>
        )}
      </div>

      {/* Transport & Scrubber Bar (h-8, joined controls) */}
      <div className="flex flex-wrap items-center gap-1.5 border-t px-2 py-1">
        <div className="flex shrink-0">
          <Button
            size="icon-xs"
            variant="outline"
            title="Step -5 frames (-200ms)"
            aria-label="Step back 5 frames"
            onClick={() => stepFrames(-5)}
          >
            <Icon icon={ArrowLeftDoubleIcon} />
          </Button>
          <Button
            size="icon-xs"
            variant="outline"
            className="-ml-px"
            title="Step -1 frame (-40ms)"
            aria-label="Step back 1 frame"
            onClick={() => stepFrames(-1)}
          >
            <Icon icon={ArrowLeft01Icon} />
          </Button>
          <Button
            size="icon-xs"
            variant={playing ? "secondary" : "outline"}
            className={cn("-ml-px", playing && "z-10")}
            title="Play / Pause (Shift+Space)"
            aria-label={playing ? "Pause" : "Play"}
            onClick={togglePlay}
          >
            <Icon icon={playing ? PauseIcon : PlayIcon} />
          </Button>
          <Button
            size="icon-xs"
            variant="outline"
            className="-ml-px"
            title="Step +1 frame (+40ms)"
            aria-label="Step forward 1 frame"
            onClick={() => stepFrames(1)}
          >
            <Icon icon={ArrowRight01Icon} />
          </Button>
          <Button
            size="icon-xs"
            variant="outline"
            className="-ml-px"
            title="Step +5 frames (+200ms)"
            aria-label="Step forward 5 frames"
            onClick={() => stepFrames(5)}
          >
            <Icon icon={ArrowRightDoubleIcon} />
          </Button>
        </div>

        <span
          ref={timecodeRef}
          className="text-foreground font-mono text-[11px] tabular-nums"
        >
          {msToSrtTime(0)}
        </span>
        <span
          ref={frameRef}
          className="text-muted-foreground hidden font-mono text-[10px] tabular-nums sm:inline"
        >
          f0
        </span>

        {/* Scrub bar (uncontrolled during playback for zero React re-renders) */}
        <input
          ref={scrubRef}
          type="range"
          aria-label="Seek video timeline"
          min={0}
          max={Math.max(durationMs, 1)}
          step={40}
          defaultValue={0}
          onPointerDown={() => {
            scrubbingRef.current = true
          }}
          onPointerUp={() => {
            scrubbingRef.current = false
          }}
          onPointerCancel={() => {
            scrubbingRef.current = false
          }}
          onChange={(e) => seekToMs(Number(e.target.value), false)}
          className="accent-foreground h-1.5 min-w-[80px] flex-1 cursor-pointer rounded-none"
        />

        <span className="text-muted-foreground hidden font-mono text-[10px] tabular-nums md:inline">
          {msToSrtTime(durationMs)}
        </span>

        {/* Speed cycle */}
        <Button
          size="xs"
          variant="outline"
          className="tabular-nums"
          title="Cycle playback speed"
          onClick={() => {
            const idx = SPEEDS.indexOf(speed as (typeof SPEEDS)[number])
            setSpeed(SPEEDS[(idx + 1) % SPEEDS.length])
          }}
        >
          {speed}×
        </Button>

        {/* BBox, Mask & Live Sub overlay toggles */}
        <div className="flex shrink-0">
          <Button
            size="xs"
            variant={showBbox ? "secondary" : "outline"}
            className={cn("relative", showBbox && "z-10")}
            title="Toggle OCR subtitle bounding box"
            onClick={() => setShowBbox(!showBbox)}
          >
            <Icon icon={showBbox ? ViewIcon : ViewOffIcon} />
            Box
          </Button>
          <Button
            size="xs"
            variant={showMask ? "secondary" : "outline"}
            className={cn("relative -ml-px", showMask && "z-10")}
            title="Dim video outside OCR box"
            onClick={() => setShowMask(!showMask)}
          >
            Mask
          </Button>
          <Button
            size="xs"
            variant={showOverlaySub ? "secondary" : "outline"}
            className={cn("relative -ml-px", showOverlaySub && "z-10")}
            title="Overlay live clean SRT above hardcoded broadcast subtitle"
            onClick={() => setShowOverlaySub(!showOverlaySub)}
          >
            Sub
          </Button>
        </div>

        {extraControls}
      </div>
    </div>
  )
})
