import { useEffect } from "react"
import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router"
import { Alert02Icon, RefreshIcon } from "@hugeicons/core-free-icons"
import { GlobalBar } from "@/components/shell/GlobalBar"
import { Icon } from "@/components/shell/Icon"
import { Rail } from "@/components/shell/Rail"
import { StatusStrip } from "@/components/shell/StatusStrip"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { api } from "@/lib/api"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { EpisodesStage } from "@/stages/EpisodesStage"
import { SubtitlesStage } from "@/stages/SubtitlesStage"
import { AlignStage } from "@/stages/AlignStage"
import { ScriptStage } from "@/stages/ScriptStage"

function parseEpParam(raw: string): number {
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1 || n > 80) {
    throw redirect({ to: "/episodes" })
  }
  return n
}

function RoutePending({ label }: { label: string }) {
  return (
    <div className="bg-background text-muted-foreground flex h-full items-center justify-center p-6 text-xs">
      <div className="border-border flex items-center gap-2 border px-3 py-2">
        <span className="bg-foreground inline-block size-1.5 animate-pulse" />
        <span>Loading {label}…</span>
      </div>
    </div>
  )
}

function RouteError({
  error,
  reset,
}: {
  error: unknown
  reset: () => void
}) {
  const msg = error instanceof Error ? error.message : String(error)
  return (
    <div className="bg-background flex h-full items-center justify-center p-6">
      <div className="border-control flex max-w-md flex-col gap-2 border p-3 text-xs">
        <div className="text-destructive flex items-center gap-1.5 font-medium">
          <Icon icon={Alert02Icon} />
          Failed to load stage
        </div>
        <p className="text-muted-foreground text-[11px]">{msg}</p>
        <div>
          <Button size="xs" variant="outline" onClick={reset}>
            <Icon icon={RefreshIcon} />
            Retry
          </Button>
        </div>
      </div>
    </div>
  )
}

function StudioShell() {
  const refreshEpisodes = useWorkspaceStore((s) => s.refreshEpisodes)

  useEffect(() => {
    void refreshEpisodes()
  }, [refreshEpisodes])

  return (
    <TooltipProvider>
      <div className="bg-background text-foreground flex h-screen flex-col overflow-hidden">
        <GlobalBar />
        <Toaster />
        <div className="flex min-h-0 flex-1">
          <Rail />
          <div className="relative min-h-0 min-w-0 flex-1">
            <Outlet />
          </div>
        </div>
        <StatusStrip />
      </div>
    </TooltipProvider>
  )
}

const rootRoute = createRootRoute({
  component: StudioShell,
  errorComponent: RouteError,
  notFoundComponent: () => {
    void router.navigate({ to: "/episodes", replace: true })
    return null
  },
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: ({ location }) => {
    const params = new URLSearchParams(location.searchStr)
    const ep = Number(params.get("ep"))
    if (Number.isInteger(ep) && ep >= 1 && ep <= 80) {
      throw redirect({
        to: "/ep/$ep/subtitles",
        params: { ep: String(ep) },
        replace: true,
      })
    }
    throw redirect({ to: "/episodes", replace: true })
  },
})

const episodesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/episodes",
  component: EpisodesStage,
})

const subtitlesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/ep/$ep/subtitles",
  loader: ({ params, abortController }) => {
    const ep = parseEpParam(params.ep)
    return api.getSubtitles(ep, "auto", abortController.signal)
  },
  staleTime: 10_000,
  pendingMs: 120,
  pendingComponent: () => <RoutePending label="subtitles & raw OCR diff" />,
  errorComponent: RouteError,
  component: function SubtitlesRouteView() {
    const { ep } = subtitlesRoute.useParams()
    const data = subtitlesRoute.useLoaderData()
    return <SubtitlesStage key={ep} ep={Number(ep)} initialData={data} />
  },
})

const alignRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/ep/$ep/align",
  loader: ({ params, abortController }) => {
    const ep = parseEpParam(params.ep)
    return api.getAlignment(ep, false, abortController.signal)
  },
  staleTime: 10_000,
  pendingMs: 120,
  pendingComponent: () => <RoutePending label="screenplay alignment" />,
  errorComponent: RouteError,
  component: function AlignRouteView() {
    const { ep } = alignRoute.useParams()
    const data = alignRoute.useLoaderData()
    return <AlignStage key={ep} ep={Number(ep)} initialData={data} />
  },
})

const scriptRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/ep/$ep/script",
  loader: ({ params, abortController }) => {
    const ep = parseEpParam(params.ep)
    return api.getAlignment(ep, false, abortController.signal)
  },
  staleTime: 10_000,
  pendingMs: 120,
  pendingComponent: () => <RoutePending label="timestamped screenplay" />,
  errorComponent: RouteError,
  component: function ScriptRouteView() {
    const { ep } = scriptRoute.useParams()
    const data = scriptRoute.useLoaderData()
    return <ScriptStage key={ep} ep={Number(ep)} initialData={data} />
  },
})

const catchAllRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "$",
  beforeLoad: () => {
    throw redirect({ to: "/episodes", replace: true })
  },
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  episodesRoute,
  subtitlesRoute,
  alignRoute,
  scriptRoute,
  catchAllRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultPreloadStaleTime: 10_000,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
