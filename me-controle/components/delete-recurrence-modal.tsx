"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { RecurrenceRuleCard } from "@/components/recurrence-rule-card"
import { McModal, McModalClose, McModalTitle, McSecondaryButton, backIcon, checkIcon } from "@/components/ui/mc-modal"
import { brl, freqShort } from "@/lib/recurrence-view"
import {
  deleteRecurringExpense,
  fetchRecurringHistory,
  restoreRecurringExpense,
  type RecurringItem,
  type RecurringSnapshot,
  type WipedTransaction,
} from "@/lib/services/expense-service"

interface DeleteRecurrenceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  item: RecurringItem
  /** Recorrências ativas que sobram depois desta sair (mostrado no aviso de "excluída"). */
  remaining: { count: number; monthly: number }
  /** Chamado depois de excluir ou desfazer, para a lista recarregar. */
  onChanged: () => void | Promise<void>
}

const UNDO_WINDOW_MS = 5600

const trashLid = (
  <>
    <path d="M9 12.5h22" stroke="#A3301A" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M16 12.5V10a1.6 1.6 0 0 1 1.6-1.6h4.8A1.6 1.6 0 0 1 24 10v2.5" fill="none" stroke="#A3301A" strokeWidth="2.2" strokeLinejoin="round" />
  </>
)

const trashBody = (
  <>
    <path d="M12 15.5l1.4 15.4a2.2 2.2 0 0 0 2.2 2h8.8a2.2 2.2 0 0 0 2.2-2L28 15.5z" fill="#fff" stroke="#A3301A" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M17.5 19.5v9M22.5 19.5v9" stroke="#A3301A" strokeWidth="2" strokeLinecap="round" />
  </>
)

const minusIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A3301A" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" className="mt-px flex-none">
    <path d="M6 12h12" />
  </svg>
)

const checkOk = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1E7A3C" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px flex-none">
    <path d="M5 12l5 5 9-10" />
  </svg>
)

export function DeleteRecurrenceModal({ open, onOpenChange, userId, item, remaining, onChanged }: DeleteRecurrenceModalProps) {
  const [phase, setPhase] = useState<"confirm" | "done">("confirm")
  const [wipe, setWipe] = useState(false)
  const [history, setHistory] = useState<{ count: number; total: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ rule: RecurringSnapshot; wiped: WipedTransaction[] } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { toast } = useToast()

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  useEffect(() => clearTimer, [])

  // Ao abrir: volta ao início e descobre o que a recorrência já gerou
  useEffect(() => {
    if (!open) return
    setPhase("confirm")
    setWipe(false)
    setResult(null)
    setHistory(null)

    let alive = true
    fetchRecurringHistory(userId, item.id)
      .then((h) => alive && setHistory(h))
      .catch(() => alive && setHistory({ count: 0, total: 0 }))
    return () => {
      alive = false
    }
  }, [open, item.id, userId])

  const count = history?.count ?? 0
  const total = history?.total ?? 0
  const canWipe = count > 0
  const wiping = wipe && canWipe

  async function confirm() {
    if (busy) return
    setBusy(true)
    try {
      const res = await deleteRecurringExpense(userId, item.id, wiping)
      setResult({ rule: res.rule, wiped: res.wiped })
      setPhase("done")
      await onChanged()

      clearTimer()
      timer.current = setTimeout(() => onOpenChange(false), UNDO_WINDOW_MS)
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error?.response?.data?.error ?? "Não foi possível excluir a recorrência.",
        variant: "destructive",
      })
    } finally {
      setBusy(false)
    }
  }

  async function undo() {
    if (busy || !result) return
    clearTimer()
    setBusy(true)
    try {
      await restoreRecurringExpense(userId, result.rule, result.wiped)
      await onChanged()
      toast({
        title: "Recorrência restaurada",
        description: `${item.name} voltou para a lista.`,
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

  const doneText = wiping
    ? `${item.name} e os ${result?.wiped.length ?? count} lançamentos foram removidos.`
    : count > 0
      ? `${item.name} saiu da lista. Os ${count} lançamentos antigos continuam no extrato.`
      : `${item.name} saiu da lista.`

  return (
    <McModal open={open} onOpenChange={handleOpenChange} className={phase === "done" ? "sm:w-[420px]" : "sm:w-[500px]"}>
      {phase === "confirm" ? (
        <div className="flex flex-col gap-3.5 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 sm:gap-[18px] sm:p-6" role="alertdialog" aria-describedby="er-d">
          <div className="flex items-start gap-3 sm:gap-3.5">
            <span className="grid h-[52px] w-[52px] flex-none place-items-center overflow-hidden rounded-[15px] bg-[#FBE6E0] dark:bg-destructive/15 sm:h-14 sm:w-14 sm:rounded-2xl">
              <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="overflow-visible">
                <g className="rm-drop">
                  <rect x="14" y="3" width="12" height="9" rx="2" fill="#CCFF00" stroke="#111311" strokeWidth="1.3" />
                  <g className="rm-coin">
                    <path d="M17.5 7.5a2.5 2.5 0 0 1 4.6-1.3M22.5 7.5a2.5 2.5 0 0 1-4.6 1.3" fill="none" stroke="#111311" strokeWidth="1.2" strokeLinecap="round" />
                  </g>
                </g>
                {trashBody}
                <g className="rm-lidx">{trashLid}</g>
              </svg>
            </span>
            <div className="flex-1 pt-1">
              <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">
                <span className="sm:hidden">Excluir de vez?</span>
                <span className="hidden sm:inline">Excluir recorrência de vez?</span>
              </McModalTitle>
              <p id="er-d" className="mt-1 text-xs leading-[1.45] text-muted-foreground sm:text-[13px]">
                <span className="sm:hidden">A regra some e não dá pra reativar.</span>
                <span className="hidden sm:inline">A regra sai da lista e não dá pra reativar depois.</span>
              </p>
            </div>
            <McModalClose className="max-sm:hidden" />
          </div>

          <RecurrenceRuleCard item={item} className="dl-nudge" />

          {/* Desktop: dois blocos */}
          <div className="hidden grid-cols-2 gap-2.5 sm:grid">
            <div className="flex flex-col gap-2.5 rounded-2xl border border-[#F0CFC6] bg-[#FFF4F1] p-3.5 dark:border-[#5A2A20] dark:bg-[#2A1511]">
              <span className="eyebrow !text-[10px] !text-[#A3301A]">O que some</span>
              <span className="flex gap-2 text-[13px] leading-[1.35]">
                {minusIcon}A regra de cobrança {item.frequency === "weekly" ? "semanal" : item.frequency === "yearly" ? "anual" : "mensal"}
              </span>
              <span className="flex gap-2 text-[13px] leading-[1.35]">{minusIcon}As próximas cobranças previstas</span>
              {wiping && (
                <span className="sc-rise flex gap-2 text-[13px] font-semibold leading-[1.35] text-[#A3301A]">
                  {minusIcon}
                  {count} lançamentos · {brl(total)}
                </span>
              )}
            </div>
            <div
              className={cn(
                "flex flex-col gap-2.5 rounded-2xl border p-3.5 transition-colors",
                wiping ? "border-border bg-[#F7F7F2] dark:bg-muted" : "border-[#CFE8D7] bg-[#F3FAF5] dark:border-[#1E4A2D] dark:bg-[#12301F]",
              )}
            >
              <span className={cn("eyebrow !text-[10px]", wiping ? "" : "!text-[#17612F] dark:!text-[#5AD69B]")}>O que fica</span>
              {count > 0 ? (
                <>
                  <span className={cn("flex gap-2 text-[13px] leading-[1.35]", wiping && "opacity-55")}>
                    {checkOk}
                    <span className="relative">
                      {count} lançamentos já gerados · <span className="font-mono-num">{brl(total)}</span>
                      {wiping && <span className="rr-cut absolute left-0 right-0 top-1/2 h-[1.5px] bg-[#A3301A]" />}
                    </span>
                  </span>
                  <span className={cn("flex gap-2 text-[13px] leading-[1.35]", wiping && "opacity-55")}>
                    {checkOk}
                    <span className="relative">
                      Relatórios dos meses anteriores
                      {wiping && <span className="rr-cut absolute left-0 right-0 top-1/2 h-[1.5px] bg-[#A3301A]" />}
                    </span>
                  </span>
                </>
              ) : (
                <span className="flex gap-2 text-[13px] leading-[1.35] text-muted-foreground">
                  {history === null ? "Conferindo o histórico…" : "Ainda não gerou nenhum lançamento."}
                </span>
              )}
            </div>
          </div>

          {/* Mobile: lista compacta */}
          <div className="overflow-hidden rounded-[14px] border border-border text-[13px] sm:hidden">
            <div className="flex items-center gap-2.5 bg-[#FFF4F1] px-3 py-[11px] dark:bg-[#2A1511]">
              {minusIcon}
              <span className="flex-1">Regra e próximas cobranças</span>
              <span className="eyebrow !text-[9px] !text-[#A3301A]">some</span>
            </div>
            <div className={cn("flex items-center gap-2.5 border-t border-border px-3 py-[11px]", wiping ? "bg-[#FFF4F1] dark:bg-[#2A1511]" : "bg-[#F3FAF5] dark:bg-[#12301F]")}>
              {wiping ? minusIcon : checkOk}
              <span className="relative flex-1">
                {count > 0 ? (
                  <>
                    {count} lançamentos · <span className="font-mono-num">{brl(total)}</span>
                    {wiping && <span className="rr-cut absolute left-0 top-1/2 h-[1.5px] w-[150px] bg-[#A3301A]" />}
                  </>
                ) : history === null ? (
                  "Conferindo o histórico…"
                ) : (
                  "Nenhum lançamento gerado"
                )}
              </span>
              <span className={cn("eyebrow !text-[9px]", wiping ? "!text-[#A3301A]" : "!text-[#1E7A3C] dark:!text-[#5AD69B]")}>
                {wiping ? "some" : "fica"}
              </span>
            </div>
          </div>

          {canWipe && (
            <button
              type="button"
              role="switch"
              aria-checked={wipe}
              onClick={() => setWipe((w) => !w)}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-colors sm:min-h-[60px] sm:px-3.5 sm:py-3",
                wipe ? "border-[#A3301A] bg-[#FFF4F1] dark:bg-[#2A1511]" : "border-border bg-card",
              )}
            >
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-[13px] font-semibold sm:text-sm">Apagar também o histórico</span>
                <span className="text-[11px] text-muted-foreground sm:text-xs">
                  {wipe ? (
                    <>
                      <span className="sm:hidden">Sai do extrato e dos relatórios</span>
                      <span className="hidden sm:inline">Os {count} lançamentos saem do extrato e dos relatórios</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">Desligado: o extrato antigo fica</span>
                      <span className="hidden sm:inline">Desligado: o extrato antigo fica como está</span>
                    </>
                  )}
                </span>
              </span>
              <span className={cn("relative h-7 w-12 flex-none rounded-full shadow-[inset_0_0_0_1.5px_#111311] transition-colors sm:h-[30px] sm:w-[52px]", wipe ? "bg-[#A3301A]" : "bg-[#F2F2EC]")}>
                <span
                  className="absolute top-1 h-5 w-5 rounded-full bg-white shadow-[0_0_0_1.5px_#111311,0_2px_4px_rgba(17,19,17,0.2)] transition-[left] duration-[250ms] [transition-timing-function:cubic-bezier(.3,.7,.3,1.4)] sm:h-[22px] sm:w-[22px]"
                  style={{ left: wipe ? 24 : 4 }}
                />
              </span>
            </button>
          )}

          <div className="flex gap-2">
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
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} />}
              </span>
              {busy ? (
                "Excluindo…"
              ) : wiping ? (
                "Excluir tudo"
              ) : (
                <>
                  <span className="sm:hidden">Excluir</span>
                  <span className="hidden sm:inline">Excluir recorrência</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3.5 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 text-center sm:px-6 sm:pb-[22px] sm:pt-7" role="status">
          <span className="grid h-[92px] w-[92px] place-items-center rounded-[28px] bg-[#FBE6E0] dark:bg-destructive/15 sm:h-24 sm:w-24">
            <svg width="72" height="72" viewBox="0 0 40 40" aria-hidden="true" className="overflow-visible">
              <g className="dl-paper">
                <rect x="14" y="4" width="12" height="9" rx="2" fill="#CCFF00" stroke="#111311" strokeWidth="1.2" />
                <path d="M17.5 8.5a2.5 2.5 0 0 1 4.6-1.3M22.5 8.5a2.5 2.5 0 0 1-4.6 1.3" fill="none" stroke="#111311" strokeWidth="1.1" strokeLinecap="round" />
              </g>
              <g className="dl-bump">{trashBody}</g>
              <g className="dl-lidclose" style={{ animationDelay: ".15s" }}>
                {trashLid}
              </g>
              <circle className="rm-dust" cx="8" cy="12" r="1.4" fill="#A3301A" style={{ ["--dx" as string]: "-4px", ["--dy" as string]: "-4px" }} />
              <circle className="rm-dust" cx="32" cy="11" r="1.4" fill="#111311" style={{ ["--dx" as string]: "4px", ["--dy" as string]: "-5px" }} />
              <circle className="rm-dust" cx="20" cy="6" r="1.2" fill="#CCFF00" stroke="#111311" strokeWidth=".6" style={{ ["--dx" as string]: "0px", ["--dy" as string]: "-6px" }} />
            </svg>
          </span>
          <div className="sc-rise" style={{ animationDelay: ".5s" }}>
            <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">Recorrência excluída</McModalTitle>
            <p className="mt-1.5 text-[13px] leading-[1.45] text-muted-foreground">{doneText}</p>
          </div>

          <div className="sc-rise flex w-full items-center justify-between gap-2.5 rounded-xl bg-[#F7F7F2] px-3 py-2.5 dark:bg-muted" style={{ animationDelay: ".6s" }}>
            <span className="eyebrow !text-[10px]">
              <span className="sm:hidden">Ativas agora</span>
              <span className="hidden sm:inline">Recorrências ativas</span>
            </span>
            <span className="font-mono-num text-[13px] font-bold sm:text-sm">
              {remaining.count} · {brl(remaining.monthly)}
              <span className="hidden sm:inline">/mês</span>
            </span>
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
