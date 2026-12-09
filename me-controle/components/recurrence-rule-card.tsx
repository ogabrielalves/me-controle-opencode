"use client"

import { cn } from "@/lib/utils"
import { categoryLabels } from "@/constants/categoryLabels"
import { categoryPalette } from "@/components/category-icon"
import { hasMerchantIcon, matchMerchantIcon } from "@/components/transaction-icon"
import { PAYMENT_LABELS, brl, freqShort, periodUnit } from "@/lib/recurrence-view"
import type { RecurringItem } from "@/lib/services/expense-service"

/** Cartão tracejado com a recorrência, no topo dos modais de cancelar e excluir. */
export function RecurrenceRuleCard({
  item,
  status,
  className,
}: {
  item: RecurringItem
  /** Pílula de status ao lado do nome (só aparece no desktop). */
  status?: { label: string; className: string }
  className?: string
}) {
  const pal = categoryPalette[item.category as keyof typeof categoryPalette] ?? { c: "#5D6159", s: "#F2F2EC" }
  const catName = categoryLabels[item.category as keyof typeof categoryLabels] ?? item.category
  const payment = item.paymentType ? (PAYMENT_LABELS[item.paymentType] ?? item.paymentType) : "Entrada"
  const merchant = hasMerchantIcon(item.name) ? matchMerchantIcon(item.name) : null

  return (
    <div
      className={cn(
        "grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-dashed border-[#C8C8BE] bg-[#F7F7F2] p-3 dark:border-[#3A3D37] dark:bg-muted sm:grid-cols-[42px_minmax(0,1fr)_auto] sm:p-3.5",
        className,
      )}
    >
      {merchant ? (
        <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-border/70 bg-white sm:h-[42px] sm:w-[42px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={merchant.src} alt={merchant.alt} className="h-[58%] w-[58%] object-contain" />
        </span>
      ) : (
        <span className="grid h-10 w-10 place-items-center rounded-xl sm:h-[42px] sm:w-[42px]" style={{ background: pal.s, color: pal.c }}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" />
          </svg>
        </span>
      )}
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold sm:text-[15px]">{item.name}</span>
          {status && (
            <span className={cn("hidden flex-none rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline-block", status.className)}>
              {status.label}
            </span>
          )}
        </span>
        <span className="truncate text-[11px] text-muted-foreground sm:text-xs">
          <span className="hidden sm:inline">{catName} · </span>
          {freqShort(item)} · {payment}
        </span>
      </span>
      <span className="text-right">
        <span className="font-mono-num block text-[15px] font-bold tracking-[-0.03em] sm:text-[17px]">
          {item.type === "income" ? "+" : ""}
          {brl(item.amount)}
        </span>
        <span className="hidden text-[11px] text-muted-foreground sm:block">{periodUnit(item)}</span>
      </span>
    </div>
  )
}
