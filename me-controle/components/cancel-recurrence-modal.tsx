"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { RecurrenceRuleCard } from "@/components/recurrence-rule-card"
import { McModal, McModalClose, McModalTitle, McSecondaryButton, checkIcon, backIcon } from "@/components/ui/mc-modal"
import { brl, dm, monthOf, timelineDatesFor } from "@/lib/recurrence-view"
import { patchRecurringExpense, type RecurringItem, type RecurringPrevious } from "@/lib/services/expense-service"

interface CancelRecurrenceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  item: RecurringItem
  /** Chamado depois de cancelar ou desfazer, para a lista recarregar. */
  onChanged: () => void | Promise<void>
  /** Estado de antes do cancelamento (a tela guarda para o "Desfazer" do aviso). */
  onCancelled?: (previous: RecurringPrevious) => void
}

const UNDO_WINDOW_MS = 5600

const CELLS: Array<[number, number]> = [
  [13, 22],
  [20, 22],
  [27, 22],
  [13, 29],
  [20, 29],
  [27, 29],
]

function isoLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function CancelRecurrenceModal({ open, onOpenChange, userId, item, onChanged, onCancelled }: CancelRecurrenceModalProps) {
  const [phase, setPhase] = useState<"confirm" | "done">("confirm")
  const [mode, setMode] = useState<"next" | "now">("next")
  const [busy, setBusy] = useState(false)
  const [previous, setPrevious] = useState<RecurringPrevious | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { toast } = useToast()

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  useEffect(() => clearTimer, [])

  useEffect(() => {
    if (!open) return
    setPhase("confirm")
    setMode("next")
    setPrevious(null)
  }, [open, item.id])

  const dates = timelineDatesFor(item, isoLocal(new Date()))
  const keep = mode === "next" ? Math.min(1, dates.length) : 0
  const cut = dates.length - keep
  const saving = item.amount * cut
  const untilMonth = monthOf(dates[dates.length - 1] ?? item.nextDate)

  async function confirm() {
    if (busy) return
    setBusy(true)
    try {
      const res = await patchRecurringExpense(userId, item.id, { action: "cancel", mode })
      setPrevious(res.previous)
      onCancelled?.(res.previous)
      setPhase("done")
      await onChanged()

      clearTimer()
      timer.current = setTimeout(() => onOpenChange(false), UNDO_WINDOW_MS)
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error?.response?.data?.error ?? "Não foi possível cancelar a recorrência.",
        variant: "destructive",
      })
    } finally {
      setBusy(false)
    }
  }

  async function undo() {
    if (busy || !previous) return
    clearTimer()
    setBusy(true)
    try {
      await patchRecurringExpense(userId, item.id, {
        action: "restore",
        active: previous.active,
        endAfter: previous.endAfter,
        nextDate: previous.nextDate,
      })
      await onChanged()
      toast({
        title: "Recorrência reativada",
        description: `${item.name} voltou a cobrar normalmente.`,
        className: "bg-emerald-50 border-emerald-200 text-emerald-900",
      })
      onOpenChange(false)
    } catch (error: any) {
      toast({ title: "Erro", description: "Não foi possível desfazer.", variant: "destructive" })
    } finally {
      setBusy(false)
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next && busy) return
    if (!next) clearTimer()
    onOpenChange(next)
  }

  const options = [
    {
      id: "next" as const,
      label: "Depois da próxima cobrança",
      short: "Depois da próxima",
      sub: `Lança a de ${dm(item.nextDate)} e encerra`,
      tag: "1 cobrança",
    },
    {
      id: "now" as const,
      label: "Agora",
      short: "Agora",
      sub: "Nenhuma cobrança futura é lançada",
      shortSub: "Nenhuma cobrança futura",
      tag: "0 cobranças",
    },
  ]

  const doneText =
    mode === "next"
      ? `Ainda lança a cobrança de ${dm(item.nextDate)} e depois para.`
      : "Nenhuma cobrança futura será lançada."

  return (
    <McModal open={open} onOpenChange={handleOpenChange} className={phase === "done" ? "sm:w-[420px]" : "sm:w-[480px]"}>
      {phase === "confirm" ? (
        <div className="flex flex-col gap-4 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 sm:gap-[18px] sm:p-6" role="alertdialog" aria-describedby="cr-d">
          <div className="flex items-start gap-3 sm:gap-3.5">
            <span className="grid h-[52px] w-[52px] flex-none place-items-center rounded-[15px] bg-[#FBE6E0] dark:bg-destructive/15 sm:h-14 sm:w-14 sm:rounded-2xl">
              <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="overflow-visible">
                <g className="rm-rspin">
                  <g className="rm-parta">
                    <path d="M9 17.5a11 11 0 0 1 18.6-6.3" fill="none" className="stroke-[#111311] dark:stroke-[#F2F2EC]" strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M28.4 6.6l-.4 4.9-4.8-.5" fill="none" className="stroke-[#111311] dark:stroke-[#F2F2EC]" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                  <g className="rm-partb">
                    <path d="M31 22.5a11 11 0 0 1-18.6 6.3" fill="none" className="stroke-[#111311] dark:stroke-[#F2F2EC]" strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M11.6 33.4l.4-4.9 4.8.5" fill="none" className="stroke-[#111311] dark:stroke-[#F2F2EC]" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                </g>
                <circle cx="20" cy="20" r="3.4" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" />
                <path className="rm-slash" d="M8.7 31.3L31.3 8.7" stroke="#A3301A" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
            </span>
            <div className="flex-1 pt-1">
              <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">Cancelar recorrência?</McModalTitle>
              <p id="cr-d" className="mt-1 text-xs leading-[1.45] text-muted-foreground sm:text-[13px]">
                <span className="sm:hidden">O que já foi lançado fica no extrato.</span>
                <span className="hidden sm:inline">Ela para de gerar cobranças. Tudo que já foi lançado continua no extrato.</span>
              </p>
            </div>
            <McModalClose className="max-sm:hidden" />
          </div>

          <RecurrenceRuleCard
            item={item}
            className="dl-nudge"
            status={
              item.status === "pausada"
                ? { label: "Pausada", className: "border border-dashed border-foreground bg-card" }
                : { label: "Ativa", className: "bg-[#E3F3E8] text-[#17612F] dark:bg-[#12301F] dark:text-[#5AD69B]" }
            }
          />

          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" role="radiogroup">
            <legend className="eyebrow mb-2 p-0 !text-[10px] sm:!text-[11px]">Quando parar?</legend>
            {options.map((o) => {
              const on = o.id === mode
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setMode(o.id)}
                  className={cn(
                    "flex min-h-14 items-center gap-3 rounded-[14px] border-[1.5px] px-3 py-3 text-left transition-colors hover:border-foreground sm:min-h-[58px] sm:px-3.5",
                    on ? "border-foreground bg-[#F1FFC2] text-[#111311] dark:bg-[#232B0A] dark:text-foreground" : "border-border bg-card",
                  )}
                >
                  <span className="grid h-5 w-5 flex-none place-items-center rounded-full border-2 border-foreground">
                    <span className={cn("h-2.5 w-2.5 rounded-full", on ? "bg-foreground" : "bg-transparent")} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-semibold">
                      <span className="sm:hidden">{o.short}</span>
                      <span className="hidden sm:inline">{o.label}</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground sm:text-xs">
                      <span className="sm:hidden">{"shortSub" in o && o.shortSub ? o.shortSub : o.sub}</span>
                      <span className="hidden sm:inline">{o.sub}</span>
                    </span>
                  </span>
                  <span className="font-mono-num hidden flex-none rounded-full border border-border bg-card px-2 py-1 text-xs font-semibold text-foreground sm:inline-block">
                    {o.tag}
                  </span>
                </button>
              )
            })}
          </fieldset>

          <div className="flex flex-col gap-3 rounded-2xl bg-[#F7F7F2] px-2.5 pb-2.5 pt-3 dark:bg-muted sm:px-4 sm:pb-3 sm:pt-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="eyebrow !text-[10px]">
                <span className="sm:hidden">Próximas</span>
                <span className="hidden sm:inline">Próximas cobranças</span>
              </span>
              <span className="text-[11px] text-muted-foreground sm:text-xs">
                <span className="hidden sm:inline">economia até {untilMonth} · </span>
                <span className="sm:hidden">economia </span>
                <span className="font-mono-num font-bold text-[#1E7A3C] dark:text-[#5AD69B]">{brl(saving)}</span>
              </span>
            </div>
            <div className="relative grid grid-cols-4 gap-0.5 sm:gap-1">
              <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 2" height="2" className="absolute left-[12%] top-3 w-[76%] sm:top-[13px]">
                <path className="rc-march" d="M0 1H100" stroke="#E8B4A8" strokeWidth="2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
              </svg>
              {dates.map((date, i) => {
                const kept = mode === "next" && i === 0
                return (
                  <div key={`${date}-${i}`} className="relative flex flex-col items-center gap-[5px] sm:gap-1.5">
                    <span
                      className={cn(
                        "grid h-[26px] w-[26px] place-items-center rounded-full border-2 sm:h-7 sm:w-7",
                        kept ? "border-[#111311] bg-[#CCFF00]" : "border-[#A3301A] bg-white",
                      )}
                    >
                      {kept ? (
                        <svg className="rm-pop" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#111311" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      ) : (
                        <svg className="rm-pop" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#A3301A" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true" style={{ animationDelay: `${i * 90}ms` }}>
                          <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                      )}
                    </span>
                    <span className={cn("font-mono-num text-[11px] font-semibold sm:text-xs", kept ? "text-foreground" : "text-[#A3301A] line-through dark:text-[#FF8A73]")}>
                      {dm(date)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-0.5">
            <McSecondaryButton type="button" icon={backIcon} onClick={() => handleOpenChange(false)} disabled={busy}>
              Manter
            </McSecondaryButton>
            <button
              type="button"
              onClick={confirm}
              disabled={busy}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#A3301A] py-0 pl-[9px] pr-[22px] text-[15px] font-medium text-white transition-colors hover:bg-[#8A2614] disabled:pointer-events-none disabled:opacity-60"
            >
              <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-white text-[#A3301A]">
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                )}
              </span>
              {busy ? "Cancelando…" : (
                <>
                  <span className="sm:hidden">Cancelar</span>
                  <span className="hidden sm:inline">Cancelar recorrência</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3.5 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 text-center sm:px-6 sm:pb-[22px] sm:pt-7" role="status">
          <span className="grid h-[92px] w-[92px] place-items-center rounded-[28px] bg-[#FBE6E0] dark:bg-destructive/15 sm:h-24 sm:w-24">
            <svg width="72" height="72" viewBox="0 0 40 40" aria-hidden="true" className="overflow-visible">
              <g className="rm-cal">
                <rect x="6" y="9" width="28" height="25" rx="4.5" fill="#fff" stroke="#111311" strokeWidth="1.6" />
                <path d="M6 16h28V13.5A4.5 4.5 0 0 0 29.5 9h-19A4.5 4.5 0 0 0 6 13.5z" fill="#111311" />
                <path d="M13 6.5v5M27 6.5v5" stroke="#111311" strokeWidth="2" strokeLinecap="round" />
              </g>
              {CELLS.map(([cx, cy], i) => {
                const kept = mode === "next" && i === 0
                const crossed = !kept && i < 1 + cut
                return (
                  <g key={i}>
                    <circle className="rm-pop" cx={cx} cy={cy} r="2.6" fill={kept ? "#CCFF00" : "#fff"} stroke="#111311" strokeWidth="1" style={{ animationDelay: `${300 + i * 70}ms` }} />
                    {crossed && (
                      <path
                        className="rm-pop"
                        d={`M${cx - 2.4} ${cy - 2.4}l4.8 4.8M${cx + 2.4} ${cy - 2.4}l-4.8 4.8`}
                        stroke="#A3301A"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        style={{ animationDelay: `${800 + i * 120}ms` }}
                      />
                    )}
                  </g>
                )
              })}
              <g className="rm-pop" style={{ animationDelay: "1.5s" }}>
                <circle cx="33" cy="32" r="6.5" fill="#111311" />
                <path d="M30 32l2.2 2.2 3.8-4.2" fill="none" stroke="#CCFF00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </svg>
          </span>
          <div className="sc-rise" style={{ animationDelay: ".5s" }}>
            <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">{item.name} cancelada</McModalTitle>
            <p className="mt-1.5 text-[13px] leading-[1.45] text-muted-foreground">{doneText}</p>
          </div>

          <div className="sc-rise flex w-full items-center justify-between gap-2.5 rounded-xl bg-[#E3F3E8] px-3 py-2.5 dark:bg-[#12301F]" style={{ animationDelay: ".6s" }}>
            <span className="eyebrow !text-[10px] !text-[#17612F] dark:!text-[#5AD69B]">Economia até {untilMonth}</span>
            <span className="font-mono-num text-sm font-bold text-[#17612F] dark:text-[#5AD69B]">{brl(saving)}</span>
          </div>

          <div className="sc-rise flex w-full gap-2" style={{ animationDelay: ".7s" }}>
            <McSecondaryButton
              type="button"
              disabled={busy}
              onClick={undo}
              className="min-h-[52px] sm:min-h-12"
              icon={
                busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                  </svg>
                )
              }
            >
              Desfazer
            </McSecondaryButton>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-foreground py-0 pl-[9px] pr-[22px] text-[15px] font-medium text-background transition-colors hover:bg-foreground/85 disabled:opacity-60 sm:min-h-12"
            >
              <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-lime text-[#111311] sm:h-[30px] sm:w-[30px]">{checkIcon}</span>
              <span className="sm:hidden">Voltar</span>
              <span className="hidden sm:inline">Voltar às recorrências</span>
            </button>
          </div>

          <div className="flex w-full items-center gap-2.5">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-muted">
              <div className="dl-timer h-full bg-[#A3301A]" />
            </div>
            <span className="hidden text-[11px] text-muted-foreground sm:inline">dá pra desfazer por 5s</span>
          </div>
        </div>
      )}
    </McModal>
  )
}
