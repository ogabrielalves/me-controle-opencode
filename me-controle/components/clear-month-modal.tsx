"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { categoryLabels } from "@/constants/categoryLabels"
import { categoryColor } from "@/components/category-icon"
import { McModal, McModalClose, McModalTitle, McSecondaryButton, checkIcon, closeIcon } from "@/components/ui/mc-modal"
import { brl } from "@/lib/recurrence-view"
import { deleteExpensesByMonth, fetchExpenseMonthSummary, type MonthExpenseSummary } from "@/lib/services/expense-service"

interface ClearMonthModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  /** Mês (0-11) e ano que vêm selecionados ao abrir. */
  defaultMonth: number
  defaultYear: number
  /** Depois de limpar: a página recarrega o extrato naquele período. */
  onCleared: (year: number, month: number) => void | Promise<void>
}

const NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
const MAX_SEGMENTS = 6
const OTHERS_COLOR = "#8A8E85"

const cap = (value: string) => value[0].toUpperCase() + value.slice(1)

function short(value: number) {
  return value >= 1000 ? `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : Math.round(value).toString()
}

/** Mantém o mês pedido se ele tem despesas; senão o último mês do ano que tenha; senão -1. */
function pickMonth(summary: MonthExpenseSummary[], preferred: number) {
  if (summary[preferred]?.count > 0) return preferred
  for (let i = summary.length - 1; i >= 0; i--) if (summary[i].count > 0) return i
  return -1
}

export function ClearMonthModal({ open, onOpenChange, userId, defaultMonth, defaultYear, onCleared }: ClearMonthModalProps) {
  const thisYear = new Date().getFullYear()
  const minYear = thisYear - 5

  const [year, setYear] = useState(defaultYear)
  const [month, setMonth] = useState(defaultMonth)
  const [summary, setSummary] = useState<MonthExpenseSummary[] | null>(null)
  const [ack, setAck] = useState(false)
  const [phase, setPhase] = useState<"confirm" | "done">("confirm")
  const [busy, setBusy] = useState(false)
  const [cleared, setCleared] = useState<{ count: number; total: number; label: string; short: string } | null>(null)
  const cache = useRef(new Map<number, MonthExpenseSummary[]>())
  const { toast } = useToast()

  // Ao abrir: volta ao período da página e ao início do fluxo. Só reage à abertura: depois de limpar,
  // a página muda o mês selecionado e isso não pode reiniciar o modal.
  useEffect(() => {
    if (!open) return
    cache.current.clear()
    setYear(defaultYear)
    setMonth(defaultMonth)
    setAck(false)
    setPhase("confirm")
    setCleared(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Resumo do ano escolhido (quantidade e total por mês)
  useEffect(() => {
    if (!open) return
    let alive = true
    const cached = cache.current.get(year)

    const apply = (data: MonthExpenseSummary[]) => {
      if (!alive) return
      setSummary(data)
      setMonth((m) => pickMonth(data, m))
    }

    if (cached) {
      apply(cached)
    } else {
      setSummary(null)
      fetchExpenseMonthSummary(userId, year)
        .then((data) => {
          cache.current.set(year, data)
          apply(data)
        })
        .catch(() => {
          if (!alive) return
          const empty = Array.from({ length: 12 }, () => ({ count: 0, total: 0, categories: [] }))
          setSummary(empty)
          setMonth(-1)
        })
    }
    return () => {
      alive = false
    }
  }, [open, year, userId])

  const current = summary && month >= 0 ? summary[month] : null
  const count = current?.count ?? 0
  const total = current?.total ?? 0
  const periodLabel = month >= 0 ? `${cap(NAMES[month])}/${year}` : String(year)
  const periodShort = month >= 0 ? `${NAMES[month].slice(0, 3)}/${String(year).slice(2)}` : String(year)
  const canClear = ack && count > 0 && !busy

  // Barra por categoria: as maiores e, se passar do limite, o resto junto em "Outros"
  const segments = (() => {
    if (!current) return []
    const list = current.categories.map((c) => ({
      name: categoryLabels[c.category as keyof typeof categoryLabels] ?? c.category,
      color: categoryColor(c.category),
      value: c.total,
    }))
    if (list.length <= MAX_SEGMENTS) return list
    const top = list.slice(0, MAX_SEGMENTS - 1)
    const rest = list.slice(MAX_SEGMENTS - 1).reduce((sum, c) => sum + c.value, 0)
    return [...top, { name: "Outros", color: OTHERS_COLOR, value: rest }]
  })()

  function changeYear(next: number) {
    if (next < minYear || next > thisYear || busy) return
    setYear(next)
    setAck(false)
  }

  async function clear() {
    if (!canClear) return
    setBusy(true)
    try {
      const res = await deleteExpensesByMonth(userId, year, month + 1, "expense")
      setCleared({ count: res.deletedCount, total, label: periodLabel, short: periodShort })
      setPhase("done")
      await onCleared(year, month)
    } catch (error: any) {
      toast({
        title: "Erro ao limpar despesas",
        description: error?.response?.data?.error || "Não foi possível concluir a limpeza.",
        variant: "destructive",
      })
    } finally {
      setBusy(false)
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next && busy) return
    onOpenChange(next)
  }

  return (
    <McModal open={open} onOpenChange={handleOpenChange} className={phase === "done" ? "sm:w-[420px]" : "sm:w-[520px]"}>
      {phase === "confirm" ? (
        <div className="flex flex-col gap-3.5 px-[18px] pb-[calc(22px+env(safe-area-inset-bottom))] pt-3 sm:gap-[18px] sm:p-6" role="alertdialog" aria-describedby="lm-d">
          <div className="flex items-start gap-3.5">
            <span className="grid h-14 w-14 flex-none place-items-center overflow-hidden rounded-2xl bg-[#FBE6E0] dark:bg-destructive/15">
              <svg width="42" height="42" viewBox="0 0 40 40" aria-hidden="true">
                <path d="M4 35.5h32" stroke="#E8B4A8" strokeWidth="1.6" strokeLinecap="round" />
                <g className="lm-fly1">
                  <rect x="7" y="27" width="6" height="7.5" rx="1" fill="#fff" stroke="#111311" strokeWidth="1.2" />
                  <path d="M8.6 29.6h2.8M8.6 31.8h2.8" stroke="#C8C8BE" strokeWidth=".9" />
                </g>
                <g className="lm-fly2">
                  <circle cx="15" cy="32" r="2.6" fill="#CCFF00" stroke="#111311" strokeWidth="1.1" />
                </g>
                <circle className="lm-puff" cx="9" cy="24" r="2.2" fill="#F0CFC6" />
                <circle className="lm-puff" cx="13" cy="22" r="1.6" fill="#F0CFC6" style={{ animationDelay: ".15s" }} />
                <g className="lm-sweep">
                  <path d="M31 3L23.5 23" stroke="#111311" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M19.5 22.5l8.5 3.2-1.6 3.6-9.8-2.8z" fill="#A3301A" stroke="#111311" strokeWidth="1.3" strokeLinejoin="round" />
                  <path d="M16.6 26.5l9.8 2.8-2.6 6.2-11.2-3.6z" fill="#CCFF00" stroke="#111311" strokeWidth="1.3" strokeLinejoin="round" />
                  <path d="M15.2 29.6l-1.5 3.4M18.6 30.6l-1.6 3.6M22 31.6l-1.6 3.4" stroke="#111311" strokeWidth="1" strokeLinecap="round" />
                </g>
              </svg>
            </span>
            <div className="flex-1 pt-0.5 sm:pt-1">
              <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">
                <span className="sm:hidden">Limpar despesas</span>
                <span className="hidden sm:inline">Limpar despesas do mês</span>
              </McModalTitle>
              <p id="lm-d" className="mt-[5px] text-[13px] leading-[1.45] text-muted-foreground">
                <span className="sm:hidden">Entradas não são afetadas.</span>
                <span className="hidden sm:inline">Remove todas as despesas do período escolhido. Entradas não são afetadas.</span>
              </p>
            </div>
            <McModalClose />
          </div>

          {/* Período */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="eyebrow">Período</span>
              <div className="flex items-center gap-1 rounded-full border border-border p-[3px]">
                <button
                  type="button"
                  onClick={() => changeYear(year - 1)}
                  disabled={year <= minYear}
                  aria-label="Ano anterior"
                  className="grid h-9 w-9 place-items-center rounded-full bg-muted text-foreground transition-opacity disabled:bg-transparent disabled:opacity-30"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 6l-6 6 6 6" />
                  </svg>
                </button>
                <span className="font-mono-num min-w-11 text-center text-sm font-bold">{year}</span>
                <button
                  type="button"
                  onClick={() => changeYear(year + 1)}
                  disabled={year >= thisYear}
                  aria-label="Próximo ano"
                  className="grid h-9 w-9 place-items-center rounded-full bg-muted text-foreground transition-opacity disabled:bg-transparent disabled:opacity-30"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
              </div>
            </div>
            <div role="radiogroup" aria-label="Mês" className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {NAMES.map((name, i) => {
                const n = summary?.[i]?.count ?? 0
                const disabled = summary !== null && n === 0
                const on = i === month && !disabled
                return (
                  <button
                    key={name}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={disabled || summary === null}
                    onClick={() => {
                      setMonth(i)
                      setAck(false)
                    }}
                    className={cn(
                      "flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] p-1 transition-colors sm:min-h-[50px]",
                      on
                        ? "border-foreground bg-foreground text-lime dark:border-lime dark:bg-lime dark:text-[#111311]"
                        : disabled
                          ? "cursor-not-allowed border-border bg-[#F7F7F2] text-[#B4B8AE] dark:bg-muted dark:text-muted-foreground/50"
                          : "border-border bg-card text-foreground hover:border-foreground",
                    )}
                  >
                    <span className="text-[13px] font-semibold capitalize">{name.slice(0, 3)}</span>
                    <span className="font-mono-num text-[10px] opacity-70">{summary === null ? "·" : disabled ? "—" : n}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Resumo do período */}
          <div className="flex flex-col gap-3 rounded-2xl bg-[#F7F7F2] px-3.5 py-3 dark:bg-muted sm:px-4 sm:py-3.5">
            {summary === null ? (
              <span className="text-sm text-muted-foreground">Conferindo as despesas…</span>
            ) : count === 0 ? (
              <span className="text-sm text-muted-foreground">Nenhuma despesa em {year}.</span>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm">
                    <strong className="font-semibold">{periodLabel}</strong> · <span className="font-mono-num">{count}</span> despesas
                  </span>
                  <span className="font-mono-num text-lg font-bold tracking-[-0.03em] text-[#A3301A] dark:text-[#FF8A73]">−{brl(total)}</span>
                </div>
                <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                  {segments.map((s, i) => (
                    <span
                      key={s.name}
                      className="lm-grow"
                      style={{ width: `${(s.value / total) * 100}%`, background: s.color, animationDelay: `${i * 70}ms` }}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
                  {segments.map((s) => (
                    <span key={s.name} className="inline-flex items-center gap-1.5 text-xs text-foreground/80">
                      <span className="h-2 w-2 rounded-[3px]" style={{ background: s.color }} />
                      {s.name} <span className="font-mono-num text-muted-foreground">{short(s.value)}</span>
                    </span>
                  ))}
                </div>
              </>
            )}
            <div className="flex items-center gap-2 border-t border-dashed border-border pt-2.5 text-xs text-[#17612F] dark:text-[#5AD69B]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1E7A3C" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
                <path d="M5 12l5 5 9-10" />
              </svg>
              <span className="sm:hidden">Entradas e recorrências futuras ficam</span>
              <span className="hidden sm:inline">Entradas e recorrências futuras continuam intactas</span>
            </div>
          </div>

          {/* Confirmação */}
          <button
            type="button"
            role="checkbox"
            aria-checked={ack}
            disabled={count === 0}
            onClick={() => setAck((a) => !a)}
            className={cn(
              "flex min-h-14 items-center gap-3 rounded-[14px] border-[1.5px] px-3.5 py-3 text-left transition-colors disabled:opacity-50",
              ack ? "border-[#A3301A] bg-[#FFF4F1] dark:bg-[#2A1511]" : "border-[#F0CFC6] bg-card dark:border-[#5A2A20]",
            )}
          >
            <span className={cn("grid h-[22px] w-[22px] flex-none place-items-center rounded-[7px] border-2 border-[#A3301A]", ack ? "bg-[#A3301A]" : "bg-card")}>
              {ack && (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path className="lm-check" d="M5 12l5 5 9-10" />
                </svg>
              )}
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="eyebrow !text-[10px] !text-[#A3301A] dark:!text-[#FF8A73]">Não dá pra desfazer</span>
              <span className="text-[13px]">
                Entendo que as{" "}
                <strong className="font-semibold">
                  {count} despesas de {periodLabel}
                </strong>{" "}
                serão excluídas para sempre
              </span>
            </span>
          </button>

          <div className="flex justify-end gap-2">
            <McSecondaryButton type="button" icon={closeIcon} onClick={() => handleOpenChange(false)} disabled={busy}>
              Cancelar
            </McSecondaryButton>
            <button
              type="button"
              onClick={clear}
              disabled={!canClear}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#A3301A] py-0 pl-[9px] pr-[22px] text-[15px] font-medium text-white transition-[opacity,background-color] hover:bg-[#8A2614] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-white text-[#A3301A]">
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} />}
              </span>
              {busy ? (
                "Limpando…"
              ) : (
                <>
                  <span className="sm:hidden">Limpar {count}</span>
                  <span className="hidden sm:inline">Limpar {count} despesas</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3.5 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-6 text-center sm:px-6 sm:pb-[22px] sm:pt-7" role="status">
          <span className="grid h-24 w-24 place-items-center rounded-[28px] bg-[#F1FFC2] dark:bg-[#232B0A]">
            <svg width="74" height="74" viewBox="0 0 40 40" aria-hidden="true" className="overflow-visible">
              <rect x="6" y="9" width="28" height="25" rx="4.5" fill="#fff" stroke="#111311" strokeWidth="1.6" />
              <path d="M6 16h28V13.5A4.5 4.5 0 0 0 29.5 9h-19A4.5 4.5 0 0 0 6 13.5z" fill="#111311" />
              <path d="M13 6.5v5M27 6.5v5" stroke="#111311" strokeWidth="2" strokeLinecap="round" />
              <rect className="lm-out" x="10" y="19" width="20" height="2.6" rx="1.3" fill="#E0573A" style={{ animationDelay: ".25s" }} />
              <rect className="lm-out" x="10" y="23.5" width="14" height="2.6" rx="1.3" fill="#E0573A" style={{ animationDelay: ".4s" }} />
              <rect className="lm-out" x="10" y="28" width="17" height="2.6" rx="1.3" fill="#E0573A" style={{ animationDelay: ".55s" }} />
              <g className="rm-pop" style={{ animationDelay: ".9s" }}>
                <circle cx="20" cy="25" r="6" fill="#CCFF00" stroke="#111311" strokeWidth="1.4" />
                <path d="M17.2 25l2 2 3.8-4" fill="none" stroke="#111311" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              <path className="lm-twinkle" d="M36 6l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#111311" style={{ animationDelay: "1.1s" }} />
              <path className="lm-twinkle" d="M3 25l.7 1.6 1.6.7-1.6.7L3 29.6l-.7-1.6-1.6-.7 1.6-.7z" fill="#111311" style={{ animationDelay: "1.5s" }} />
            </svg>
          </span>
          <div className="sc-rise" style={{ animationDelay: ".5s" }}>
            <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">{cleared?.label} limpo</McModalTitle>
            <p className="mt-1.5 text-[13px] leading-[1.45] text-muted-foreground">
              <span className="font-mono-num">{cleared?.count ?? 0}</span> despesas removidas. As entradas continuam no extrato.
            </p>
          </div>

          <div className="sc-rise flex w-full items-center justify-between gap-2.5 rounded-xl bg-[#F7F7F2] px-3 py-2.5 dark:bg-muted" style={{ animationDelay: ".6s" }}>
            <span className="eyebrow !text-[10px]">Gastos de {cleared?.short}</span>
            <span className="font-mono-num text-sm font-bold">
              <span className="mr-2 font-medium text-[#A3301A] line-through dark:text-[#FF8A73]">{brl(cleared?.total ?? 0)}</span>R$ 0,00
            </span>
          </div>

          <div className="sc-rise flex w-full" style={{ animationDelay: ".7s" }}>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-foreground py-0 pl-[9px] pr-[22px] text-[15px] font-medium text-background transition-colors hover:bg-foreground/85"
            >
              <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-lime text-[#111311]">{checkIcon}</span>
              Voltar ao extrato
            </button>
          </div>
        </div>
      )}
    </McModal>
  )
}
