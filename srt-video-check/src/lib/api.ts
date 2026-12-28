import type {
  AlignedSubtitle,
  AlignmentPayload,
  DiffData,
  EpisodeSubtitlesResponse,
  EpisodeSummary,
  SubtitleEntry,
  SubtitleSource,
} from "@/types/studio"

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Request failed (${res.status})`,
    )
  }
  return data as T
}

export const api = {
  listEpisodes(signal?: AbortSignal): Promise<{ episodes: EpisodeSummary[] }> {
    return jsonFetch("/api/episodes", { signal })
  },

  getSubtitles(
    ep: number,
    source: SubtitleSource = "auto",
    signal?: AbortSignal,
  ): Promise<EpisodeSubtitlesResponse> {
    return jsonFetch(
      `/api/episodes/${ep}/data?source=${encodeURIComponent(source)}`,
      { signal },
    )
  },

  saveSubtitles(
    ep: number,
    subtitles: SubtitleEntry[],
    opts?: { merge?: boolean; toleranceMs?: number },
  ): Promise<{
    ok: boolean
    savedPath: string
    count: number
    subtitles: SubtitleEntry[]
    diff: DiffData | null
  }> {
    return jsonFetch(`/api/episodes/${ep}/srt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subtitles,
        merge: opts?.merge ?? false,
        toleranceMs: opts?.toleranceMs ?? 1000,
      }),
    })
  },

  getAlignment(
    ep: number,
    liveScenes = false,
    signal?: AbortSignal,
  ): Promise<AlignmentPayload> {
    return jsonFetch(
      `/api/episodes/${ep}/alignment${liveScenes ? "?liveScenes=1" : ""}`,
      { signal },
    )
  },

  runAutoMatch(
    ep: number,
    subtitles?: Array<Pick<SubtitleEntry, "startMs" | "endMs" | "text">>,
  ): Promise<{ ok: boolean; alignment: AlignmentPayload }> {
    return jsonFetch(`/api/episodes/${ep}/match/auto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subtitles ? { subtitles } : {}),
    })
  },

  saveAlignment(
    ep: number,
    subtitles: Array<
      Pick<AlignedSubtitle, "startMs" | "endMs" | "text" | "lineId">
    >,
    unmatchedReasons?: Record<string, "unsubtitled" | "dvd_cut">,
    unmatchedSources?: Record<string, "human" | "ai">,
  ): Promise<{
    ok: boolean
    savedFiles: string[]
    alignment: AlignmentPayload
  }> {
    return jsonFetch(`/api/episodes/${ep}/match/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subtitles, unmatchedReasons, unmatchedSources }),
    })
  },

  setUnmatchedReason(
    ep: number,
    lineIds: string[],
    unmatchedReason: "unsubtitled" | "dvd_cut" | null,
    unmatchedSource: "human" | "ai" = "human",
  ): Promise<{
    ok: boolean
    updated: number
    alignment: AlignmentPayload
  }> {
    return jsonFetch(`/api/episodes/${ep}/match/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineIds, unmatchedReason, unmatchedSource }),
    })
  },

  editScriptLockstep(
    ep: number,
    payload: {
      sceneNumber: number
      perfIndex: number
      dialogPerfIndex?: number
      speaker?: string
      line?: string
      description?: string
      reactor?: string
    },
  ): Promise<{
    ok: boolean
    syncedFiles: string[]
    warnings: string[]
    alignment: AlignmentPayload
  }> {
    return jsonFetch(`/api/episodes/${ep}/script/line`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  },

  getTimestampedExport(ep: number, signal?: AbortSignal): Promise<unknown> {
    return jsonFetch(`/api/episodes/${ep}/export/timestamped`, { signal })
  },

  downloadSrtUrl(ep: number, source: "clean" | "raw" | "matched" = "clean") {
    return `/api/episodes/${ep}/download?source=${source}`
  },

  downloadTimestampedUrl(ep: number) {
    return `/api/episodes/${ep}/export/timestamped?download=1`
  },
}
