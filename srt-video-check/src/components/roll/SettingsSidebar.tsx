import { useEffect, useState } from "react"
import {
  ArrowLeftDoubleIcon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons"
import type { ReactNode } from "react"
import { Icon } from "@/components/shell/Icon"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const WIDTHS = {
  roll: "w-64",
  inspector: "w-72",
} as const

/**
 * One workspace column (exact every-building pattern):
 * Roll (w-64) sits first, Inspector (w-72) sits directly to its right.
 * Below 1024px a column becomes a slide-over sheet.
 */
export function SettingsSidebar({
  title,
  header,
  width = "inspector",
  open,
  onOpenChange,
  children,
  footer,
}: {
  title: string
  header?: ReactNode
  width?: keyof typeof WIDTHS
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  footer?: ReactNode
}) {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 1024px)").matches
      : true,
  )

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)")
    const change = () => {
      setDesktop(media.matches)
      onOpenChange(media.matches)
    }
    media.addEventListener("change", change)
    return () => media.removeEventListener("change", change)
  }, [onOpenChange])

  if (desktop) {
    return open ? (
      <aside
        aria-label={title}
        className={cn(
          "bg-background flex h-full shrink-0 flex-col border-r",
          WIDTHS[width],
        )}
      >
        <div className="flex h-8 shrink-0 items-center gap-1 border-b pr-1 pl-2">
          {header ?? (
            <h2 className="min-w-0 flex-1 truncate text-xs font-medium">
              {title}
            </h2>
          )}
          <Button
            size="icon-xs"
            variant="ghost"
            className="shrink-0"
            aria-label={`Hide ${title}`}
            title={`Hide ${title}`}
            onClick={() => onOpenChange(false)}
          >
            <Icon icon={ArrowLeftDoubleIcon} />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="shrink-0 border-t p-2">{footer}</div>}
      </aside>
    ) : null
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="inset-y-0 left-0 flex h-svh w-[min(90vw,320px)] max-w-none translate-x-0 translate-y-0 flex-col gap-0 p-0 sm:max-w-none"
      >
        <div className="flex h-9 shrink-0 items-center gap-1 border-b pr-1.5 pl-2">
          <DialogTitle className={cn("min-w-0 flex-1 truncate text-xs font-medium", header && "sr-only")}>
            {title}
          </DialogTitle>
          {header}
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`Close ${title}`}
            onClick={() => onOpenChange(false)}
          >
            <Icon icon={ArrowLeftDoubleIcon} />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="shrink-0 border-t p-2">{footer}</div>}
      </DialogContent>
    </Dialog>
  )
}

export function SettingsSection({
  title,
  children,
  defaultOpen = true,
}: {
  title: string
  children: ReactNode
  defaultOpen?: boolean
}) {
  return (
    <details open={defaultOpen} className="group/section border-b">
      <summary className="hover:bg-muted focus-visible:ring-ring flex h-7 cursor-pointer list-none items-center gap-1.5 px-2 text-xs font-medium outline-none select-none focus-visible:ring-1 focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <Icon
          icon={ArrowRight01Icon}
          className="transition-transform group-open/section:rotate-90"
        />
        {title}
      </summary>
      <div className="flex flex-col gap-1.5 px-2 pt-0.5 pb-2 text-xs">
        {children}
      </div>
    </details>
  )
}
