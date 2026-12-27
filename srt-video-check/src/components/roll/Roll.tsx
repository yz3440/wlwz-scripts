import { memo, type ReactNode } from "react"
import { Settings02Icon, SidebarLeftIcon } from "@hugeicons/core-free-icons"
import type { RowTone } from "@/types/studio"
import { Icon } from "@/components/shell/Icon"
import { Button } from "@/components/ui/button"
import { SettingsSidebar } from "@/components/roll/SettingsSidebar"
import { useWorkspaceStore } from "@/stores/workspace-store"
import { cn } from "@/lib/utils"

export function Roll({
  title,
  header,
  children,
  footer,
}: {
  title: string
  header?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  const open = useWorkspaceStore((s) => s.rollOpen)
  const setOpen = useWorkspaceStore((s) => s.setRollOpen)
  return (
    <SettingsSidebar
      title={title}
      header={header}
      width="roll"
      open={open}
      onOpenChange={setOpen}
      footer={footer}
    >
      {children}
    </SettingsSidebar>
  )
}

export function Inspector({
  title,
  header,
  children,
  footer,
}: {
  title: string
  header?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  const open = useWorkspaceStore((s) => s.inspectorOpen)
  const setOpen = useWorkspaceStore((s) => s.setInspectorOpen)
  return (
    <SettingsSidebar
      title={title}
      header={header}
      width="inspector"
      open={open}
      onOpenChange={setOpen}
      footer={footer}
    >
      {children}
    </SettingsSidebar>
  )
}

export function ColumnToggles({
  rollLabel = "List",
  inspectorLabel = "Inspector",
}: {
  rollLabel?: string
  inspectorLabel?: string
}) {
  const rollOpen = useWorkspaceStore((s) => s.rollOpen)
  const setRollOpen = useWorkspaceStore((s) => s.setRollOpen)
  const inspectorOpen = useWorkspaceStore((s) => s.inspectorOpen)
  const setInspectorOpen = useWorkspaceStore((s) => s.setInspectorOpen)

  return (
    <div className="flex shrink-0">
      <Button
        size="xs"
        variant={rollOpen ? "secondary" : "outline"}
        className={cn("relative focus-visible:z-20", rollOpen && "z-10")}
        aria-expanded={rollOpen}
        title={rollOpen ? `Hide ${rollLabel}` : `Show ${rollLabel}`}
        onClick={() => setRollOpen(!rollOpen)}
      >
        <Icon icon={SidebarLeftIcon} />
        {rollLabel}
      </Button>
      <Button
        size="xs"
        variant={inspectorOpen ? "secondary" : "outline"}
        className={cn("relative -ml-px focus-visible:z-20", inspectorOpen && "z-10")}
        aria-expanded={inspectorOpen}
        title={
          inspectorOpen ? `Hide ${inspectorLabel}` : `Show ${inspectorLabel}`
        }
        onClick={() => setInspectorOpen(!inspectorOpen)}
      >
        <Icon icon={Settings02Icon} />
        {inspectorLabel}
      </Button>
    </div>
  )
}

export function RollTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="min-w-0 flex-1 truncate text-xs font-medium">{children}</h2>
  )
}

export function RollMeta({ children }: { children: ReactNode }) {
  return (
    <div className="text-muted-foreground flex flex-col gap-1 border-b px-2 py-1.5 text-[11px]">
      {children}
    </div>
  )
}

export function RollSection({
  title,
  action,
  children,
  className,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn("border-b px-2 pt-1 pb-2", className)}>
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
          {title}
        </h3>
        {action}
      </div>
      <div className="flex flex-col text-xs">{children}</div>
    </section>
  )
}

const TONES: Record<RowTone, string> = {
  muted: "text-muted-foreground",
  active: "text-chart-2",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
}

export function toneClass(tone: RowTone): string {
  return TONES[tone]
}

/**
 * Dense outlined row from every-building: consecutive rows share their edges
 * via `-mt-px`; the active row takes `border-foreground bg-foreground/10`.
 */
export const RollRow = memo(function RollRow({
  leading,
  label,
  sublabel,
  detail,
  tone = "muted",
  active,
  muted,
  disabled,
  title,
  onClick,
  trailing,
}: {
  leading?: ReactNode
  label: ReactNode
  sublabel?: ReactNode
  detail?: ReactNode
  tone?: RowTone
  active?: boolean
  muted?: boolean
  disabled?: boolean
  title?: string
  onClick?: () => void
  trailing?: ReactNode
}) {
  const body = (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-1">
      <div className="flex min-w-0 items-center gap-1.5">
        {leading}
        <span className={cn("min-w-0 flex-1 truncate text-xs", active && "font-medium")}>
          {label}
        </span>
        {detail !== undefined && (
          <span
            className={cn("shrink-0 text-[10px] tabular-nums", toneClass(tone))}
          >
            {detail}
          </span>
        )}
      </div>
      {sublabel !== undefined && (
        <div className="text-muted-foreground flex min-w-0 items-center justify-between gap-1.5 text-[10px]">
          {sublabel}
        </div>
      )}
    </div>
  )

  if (!onClick) {
    return (
      <div className={cn("flex items-center gap-1 px-1.5", muted && "text-muted-foreground")} title={title}>
        {body}
        {trailing}
      </div>
    )
  }

  return (
    <div
      className="relative -mt-px flex items-center gap-1 first:mt-0 hover:z-20 has-[button[aria-current]]:z-10"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 42px" }}
    >
      <button
        type="button"
        className={cn(
          "border-control bg-background flex min-h-6 min-w-0 flex-1 items-center border px-1.5 text-left outline-none",
          "hover:border-foreground hover:bg-muted",
          "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-1",
          "disabled:cursor-not-allowed disabled:opacity-50",
          muted && "text-muted-foreground",
          active &&
            "border-foreground bg-foreground/10 hover:bg-foreground/10 dark:bg-foreground/15",
        )}
        aria-current={active ? "true" : undefined}
        disabled={disabled}
        title={title}
        onClick={onClick}
      >
        {body}
      </button>
      {trailing}
    </div>
  )
})
