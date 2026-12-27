import { HugeiconsIcon } from "@hugeicons/react"
import type { IconSvgElement } from "@hugeicons/react"
import { cn } from "@/lib/utils"

/** Line icon at the density scale: size-3 unless a size class is given. */
export function Icon({
  icon,
  className,
}: {
  icon: IconSvgElement
  className?: string
}) {
  return (
    <HugeiconsIcon
      icon={icon}
      strokeWidth={2}
      aria-hidden
      className={cn("size-3 shrink-0", className)}
    />
  )
}
