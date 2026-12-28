export interface BoundingBox {
  x: number
  y: number
  w: number
  h: number
}

export type EpisodeStatus = "matched" | "srt_ready" | "ocr_ready" | "video_only"

export interface EpisodeSummary {
  episode_number: number
  title: string
  width: number
  height: number
  subtitle_boundingbox: BoundingBox
  viewport_boundingbox: BoundingBox
  video_url: string
  has_video: boolean
  has_tsv: boolean
  has_srt: boolean
  has_script: boolean
  scene_count: number
  has_matched: boolean
  has_timestamped: boolean
  clean_match_dir: string | null
  srt_count: number
  matched_srt_count: number
  tagged_srt_count: number
  missing_srt_tags: number
  total_script_lines: number
  unmatched_untagged_lines: number
  unsubtitled_lines: number
  dvd_cut_lines: number
  ai_tagged_lines: number
  status: EpisodeStatus
}

export interface SubtitleEntry {
  index: number
  startMs: number
  endMs: number
  startTime: string
  endTime: string
  text: string
  frames?: number
}

export interface DiffEntryInfo {
  status: "unchanged" | "modified" | "merged" | "added"
  rawTexts: string[]
  rawCount: number
  rawStartMs?: number
  rawEndMs?: number
}

export interface DiffSummary {
  rawCount: number
  cleanCount: number
  unchanged: number
  modified: number
  merged: number
  added: number
  deleted: number
}

export interface DiffData {
  summary: DiffSummary
  byCleanIndex: Record<string, DiffEntryInfo>
  deletedClusters: SubtitleEntry[]
}

export type SubtitleSource = "auto" | "clean" | "raw" | "matched"

export interface EpisodeSubtitlesResponse {
  episode: number
  sourceLoaded: "clean" | "raw" | "matched" | "none"
  availableSources: Array<"clean" | "raw" | "matched">
  subtitles: SubtitleEntry[]
  diff: DiffData | null
}

export interface AlignedSubtitle extends SubtitleEntry {
  lineId: string | null
  speaker: string | null
  coverage: number | null
  orphan: boolean
  orderViolation: boolean
  lowSim: boolean
}

export interface LinkedSubtitleRef {
  index: number
  startMs: number
  endMs: number
  startTime: string
  endTime: string
  text: string
  coverage: number | null
}

export type UnmatchedReason = "unsubtitled" | "dvd_cut"
export type UnmatchedSource = "human" | "ai"

export interface DialogLinePerformance {
  type: "line"
  dialogPerfIndex: number
  line: string
  lineId: string
  textToMatch: string
  startMs: number | null
  endMs: number | null
  startTime: string | null
  endTime: string | null
  subtitleIndices: number[]
  subtitles: LinkedSubtitleRef[]
  sandwichedUnmatched: boolean
  unmatchedReason?: UnmatchedReason | null
  unmatchedSource?: UnmatchedSource | null
}

export interface SpeakerActionPerformance {
  type: "speaker-action"
  dialogPerfIndex: number
  description: string
}

export interface ReactionPerformance {
  type: "reaction"
  dialogPerfIndex: number
  reactor: string
  description: string
}

export type DialogSubPerformance =
  | DialogLinePerformance
  | SpeakerActionPerformance
  | ReactionPerformance

export interface ActionBlock {
  type: "action"
  perfIndex: number
  description: string
}

export interface DialogBlock {
  type: "dialog"
  perfIndex: number
  speaker: string
  performances: DialogSubPerformance[]
}

export type ScenePerformance = ActionBlock | DialogBlock

export interface EnrichedScene {
  sceneNumber: number
  type: "normal" | "cutscene"
  rawDescription: string
  location?: string
  timeOfDay?: string | null
  context?: string | null
  cutSceneName?: string
  plot?: string
  performances?: ScenePerformance[]
  totalLines: number
  matchedLines: number
  startMs: number | null
  endMs: number | null
  startTime: string | null
  endTime: string | null
  schemaValid: boolean
  schemaError: string | null
}

export interface VerificationGate {
  schemaOk: boolean
  schemaErrors: Array<{ sceneNumber: number; error: string }>
  zeroOrphans: boolean
  orphanIndices: number[]
  untaggedCount: number
  untaggedIndices: number[]
  monotonic: boolean
  orderViolationIndices: number[]
  lowSimCount: number
  lowSimIndices: number[]
  sandwichedUnmatchedCount: number
  sandwichedLineIds: string[]
  srtParity: boolean
  taggedSubtitles: number
  totalSubtitles: number
  matchedLines: number
  totalLines: number
  lineCoveragePct: number
  subtitleCoveragePct: number
  allPassed: boolean
}

export interface AlignmentPayload {
  episode: number
  title: string
  sourceKind: string
  hasCleanMatch: boolean
  cleanMatchDir: string | null
  subtitles: AlignedSubtitle[]
  script: {
    name: string
    episodeNumber: number
    scenes: EnrichedScene[]
  }
  gate: VerificationGate
}

export type RowTone = "muted" | "active" | "success" | "warning" | "danger"
