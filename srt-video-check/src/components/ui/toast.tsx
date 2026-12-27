import * as React from "react"
import { Toast as ToastPrimitive } from "@base-ui/react/toast"
import {
  Alert02Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
  MultiplicationSignCircleIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const toast = ToastPrimitive.createToastManager()

function ToastIcon({ type }: { type: string | undefined }) {
  let icon: React.ReactNode = null
  if (type === "success")
    icon = <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} className="text-success size-3.5" aria-hidden />
  else if (type === "info")
    icon = <HugeiconsIcon icon={InformationCircleIcon} strokeWidth={2} className="size-3.5" aria-hidden />
  else if (type === "warning")
    icon = <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} className="text-warning size-3.5" aria-hidden />
  else if (type === "error")
    icon = <HugeiconsIcon icon={MultiplicationSignCircleIcon} strokeWidth={2} className="text-destructive size-3.5" aria-hidden />
  if (!icon) return null
  return <span className="shrink-0">{icon}</span>
}

function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager()
  return toasts.map((toastItem) => (
    <ToastPrimitive.Root
      key={toastItem.id}
      toast={toastItem}
      className={cn(
        "bg-popover text-popover-foreground border-control pointer-events-auto mb-1.5 flex w-full items-center gap-2 rounded-none border p-2 pl-2.5 shadow-sm outline-none select-none",
      )}
    >
      <ToastPrimitive.Content className="flex w-full items-center gap-2">
        <ToastIcon type={toastItem.type} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <ToastPrimitive.Title className="text-xs font-medium" />
          <ToastPrimitive.Description className="text-muted-foreground text-[11px]" />
        </div>
        <ToastPrimitive.Close
          aria-label="Close"
          render={<Button variant="ghost" size="icon-xs" />}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden />
        </ToastPrimitive.Close>
      </ToastPrimitive.Content>
    </ToastPrimitive.Root>
  ))
}

function Toaster({
  children,
  toastManager = toast,
  ...props
}: ToastPrimitive.Provider.Props) {
  return (
    <ToastPrimitive.Provider toastManager={toastManager} {...props}>
      {children}
      <ToastPrimitive.Portal>
        <ToastPrimitive.Viewport className="pointer-events-none fixed right-3 bottom-8 z-50 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col outline-none">
          <ToastList />
        </ToastPrimitive.Viewport>
      </ToastPrimitive.Portal>
    </ToastPrimitive.Provider>
  )
}

export { Toaster, toast }
