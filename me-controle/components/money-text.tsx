"use client"

import { cn } from "@/lib/utils"

export function MoneyText({
  value,
  visible,
  masked = "R$ \u2022\u2022\u2022\u2022\u2022\u2022",
  className,
}: {
  value: string
  visible: boolean
  masked?: string
  className?: string
}) {
  return (
    <span className={cn("relative inline-block whitespace-nowrap", className)}>
      <span
        className={cn(
          "transition-opacity duration-150",
          visible ? "opacity-100" : "opacity-0 select-none pointer-events-none",
        )}
        aria-hidden={!visible}
      >
        {value}
      </span>
      <span
        className={cn(
          "absolute inset-0 transition-opacity duration-150",
          visible ? "opacity-0" : "opacity-100",
        )}
        aria-hidden={visible}
      >
        {masked}
      </span>
    </span>
  )
}
