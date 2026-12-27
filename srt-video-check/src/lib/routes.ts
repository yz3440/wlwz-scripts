export type Stage = "episodes" | "subtitles" | "align" | "script"

export const studioHref = {
  episodes: () => "/episodes",
  subtitles: (ep: number) => `/ep/${ep}/subtitles`,
  align: (ep: number) => `/ep/${ep}/align`,
  script: (ep: number) => `/ep/${ep}/script`,
}

export function stageForPathname(pathname: string): Stage {
  if (/^\/ep\/\d+\/subtitles\/?$/.test(pathname)) return "subtitles"
  if (/^\/ep\/\d+\/align\/?$/.test(pathname)) return "align"
  if (/^\/ep\/\d+\/script\/?$/.test(pathname)) return "script"
  return "episodes"
}

export function episodeForPathname(pathname: string): number | null {
  const m = pathname.match(/^\/ep\/(\d+)\//)
  return m ? Number(m[1]) : null
}
