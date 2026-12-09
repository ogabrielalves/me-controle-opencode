"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { categoryLabels } from "@/constants/categoryLabels"
import { CategoryIcon } from "@/components/category-icon"
import { PaymentCardArt } from "@/components/payment-card-art"
import { McModal, McModalClose, McModalTitle, McSecondaryButton, checkIcon, closeIcon } from "@/components/ui/mc-modal"
import {
  deleteExpense,
  fetchInstallmentSeries,
  fetchMonthBalance,
  restoreExpenses,
  type DeletedExpense,
  type InstallmentSeries,
} from "@/lib/services/expense-service"

export interface DeleteTransaction {
  id: string
  name: string
  type: "expense" | "income"
  amount: number
  category: string
  paymentType: string | null
  /** yyyy-mm-dd */
  date: string
}

interface DeleteExpenseModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  transaction: DeleteTransaction
}

const PAYMENT_LABELS: Record<string, string> = {
  pix: "PIX",
  credit: "Crédito",
  debit: "Débito",
  cash: "Dinheiro",
}

const UNDO_WINDOW_MS = 5600
const INSTALLMENT_NAME = /^(.*) \((\d+)\/(\d+)\)$/

function brl(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

function signed(value: number) {
  return `${value < 0 ? "−" : ""}${brl(Math.abs(value))}`
}

function parseISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

function shortDate(iso: string) {
  return parseISO(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "")
}

function monthShort(iso: string) {
  return parseISO(iso).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")
}

function monthLong(iso: string) {
  return parseISO(iso).toLocaleDateString("pt-BR", { month: "long" })
}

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

export function DeleteExpenseModal({ open, onOpenChange, userId, transaction }: DeleteExpenseModalProps) {
  const [phase, setPhase] = useState<"confirm" | "done">("confirm")
  const [scope, setScope] = useState<"one" | "following">("one")
  const [series, setSeries] = useState<InstallmentSeries | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isUndoing, setIsUndoing] = useState(false)
  const [deleted, setDeleted] = useState<DeletedExpense[]>([])
  const [balanceAfter, setBalanceAfter] = useState<number | undefined>()
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { toast } = useToast()

  const isIncome = transaction.type === "income"
  const match = INSTALLMENT_NAME.exec(transaction.name)
  const displayName = series?.isInstallment && match ? match[1] : transaction.name

  // Ao abrir: volta ao início e descobre se é parcela
  useEffect(() => {
    if (!open) return
    setPhase("confirm")
    setScope("one")
    setSeries(null)
    setDeleted([])
    setBalanceAfter(undefined)

    if (isIncome || !match) return
    let alive = true
    fetchInstallmentSeries(userId, transaction.id)
      .then((data) => alive && setSeries(data))
      .catch(() => {})
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, transaction.id, userId])

  function clearCloseTimer() {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = null
  }

  useEffect(() => clearCloseTimer, [])

  const following = series?.isInstallment ? series.following ?? [] : []
  const hasChoice = following.length > 1
  const followingTotal = following.reduce((sum, p) => sum + p.amount, 0)
  const isAll = hasChoice && scope === "following"
  const count = isAll ? following.length : 1
  const lastInstallmentDate = following[following.length - 1]?.date

  async function handleDelete() {
    if (isLoading) return
    setIsLoading(true)
    try {
      const result = await deleteExpense(userId, transaction.id, isAll ? "following" : "one")
      setDeleted(result.deleted)
      setBalanceAfter(await fetchMonthBalance(userId, transaction.date))
      window.dispatchEvent(new Event("localStorageUpdate"))
      setPhase("done")

      clearCloseTimer()
      closeTimer.current = setTimeout(() => onOpenChange(false), UNDO_WINDOW_MS)
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error?.response?.data?.error || error?.message || "Não foi possível excluir o lançamento.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  async function handleUndo() {
    if (isUndoing) return
    clearCloseTimer()
    setIsUndoing(true)
    try {
      await restoreExpenses(userId, deleted)
      window.dispatchEvent(new Event("localStorageUpdate"))
      toast({
        title: "Lançamento restaurado",
        description: count > 1 ? `${count} parcelas voltaram ao extrato.` : `"${displayName}" voltou ao extrato.`,
        className: "bg-emerald-50 border-emerald-200 text-emerald-900",
      })
      onOpenChange(false)
    } catch (error: any) {
      toast({ title: "Erro", description: "Não foi possível desfazer.", variant: "destructive" })
    } finally {
      setIsUndoing(false)
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next && (isLoading || isUndoing)) return
    if (!next) clearCloseTimer()
    onOpenChange(next)
  }

  const ctaLabel = isAll ? `Excluir ${count} parcelas` : series?.isInstallment ? "Excluir parcela" : "Excluir lançamento"

  const doneTitle = isAll
    ? `${count} parcelas excluídas`
    : series?.isInstallment
      ? "Parcela excluída"
      : isIncome
        ? "Entrada excluída"
        : "Despesa excluída"
  const doneText = isAll
    ? `${displayName} · parcelas ${series?.index} a ${series?.total} saíram do extrato.`
    : series?.isInstallment
      ? `${displayName} · parcela ${series.index}/${series.total} saiu do extrato de ${monthLong(transaction.date)}.`
      : `${displayName} saiu do extrato de ${monthLong(transaction.date)}.`

  const options = [
    {
      id: "one" as const,
      label: "Só esta parcela",
      sub: `Parcela ${series?.index} de ${series?.total} · ${shortDate(transaction.date)}`,
      amount: `−${brl(transaction.amount)}`,
    },
    {
      id: "following" as const,
      label: "Esta e as próximas",
      sub: `${following.length} parcelas · de ${monthShort(transaction.date)} a ${lastInstallmentDate ? monthShort(lastInstallmentDate) : ""}`,
      amount: `−${brl(followingTotal)}`,
    },
  ]

  return (
    <McModal open={open} onOpenChange={handleOpenChange} className="sm:w-[460px]">
      {phase === "confirm" ? (
        <div className="flex flex-col gap-4 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 sm:gap-[18px] sm:px-6 sm:pb-6 sm:pt-6" role="alertdialog" aria-describedby="del-d">
          <div className="flex items-start gap-3 sm:gap-3.5">
            <span className="grid h-[52px] w-[52px] flex-none place-items-center rounded-[15px] bg-[#FBE6E0] dark:bg-destructive/15 sm:h-14 sm:w-14 sm:rounded-2xl">
              <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
                <g className="dl-lid">{trashLid}</g>
                {trashBody}
              </svg>
            </span>
            <div className="flex-1 pt-1">
              <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">Excluir lançamento?</McModalTitle>
              <p id="del-d" className="mt-1 text-xs leading-[1.45] text-muted-foreground sm:text-[13px]">
                <span className="sm:hidden">Sai do extrato e dos gráficos.</span>
                <span className="hidden sm:inline">
                  Ele sai do extrato e dos gráficos. Essa ação não pode ser desfeita depois de alguns segundos.
                </span>
              </p>
            </div>
            <McModalClose className="max-sm:hidden" />
          </div>

          {/* Lançamento */}
          <div className="dl-nudge grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-dashed border-[#C8C8BE] bg-[#F7F7F2] p-3 dark:border-[#3A3D37] dark:bg-muted sm:grid-cols-[42px_minmax(0,1fr)_auto] sm:p-3.5">
            <CategoryIcon category={transaction.category} className="!h-10 !w-10 !rounded-xl sm:!h-[42px] sm:!w-[42px]" iconClassName="!h-[18px] !w-[18px]" />
            <span className="flex min-w-0 flex-col gap-1">
              <span className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold sm:text-[15px]">{displayName}</span>
                {series?.isInstallment && (
                  <span className="font-mono-num flex-none rounded-full border border-border bg-card px-[7px] py-0.5 text-[11px]">
                    {series.index}/{series.total}
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground sm:text-xs">
                {!isIncome && transaction.paymentType ? (
                  <span className="hidden h-3 w-[18px] flex-none overflow-hidden sm:grid [&_img]:h-3 [&_img]:w-auto [&_svg]:h-3 [&_svg]:w-auto">
                    <PaymentCardArt type={transaction.paymentType} />
                  </span>
                ) : null}
                <span className="truncate">
                  {categoryLabels[transaction.category as keyof typeof categoryLabels] ?? transaction.category}
                  {!isIncome && transaction.paymentType ? ` · ${PAYMENT_LABELS[transaction.paymentType] ?? transaction.paymentType}` : ""}
                  {` · ${shortDate(transaction.date)}`}
                </span>
              </span>
            </span>
            <span className={cn("font-mono-num text-[15px] font-bold tracking-[-0.03em] sm:text-[17px]", isIncome && "text-[#1E7A3C] dark:text-[#5AD69B]")}>
              {isIncome ? "+" : "−"}
              {brl(transaction.amount)}
            </span>
          </div>

          {/* Escopo (só quando há mais de uma parcela a partir desta) */}
          {hasChoice && (
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" role="radiogroup">
              <legend className="eyebrow mb-2 p-0 !text-[10px] sm:!text-[11px]">
                <span className="sm:hidden">É parcelado · o que excluir?</span>
                <span className="hidden sm:inline">É um parcelamento · o que excluir?</span>
              </legend>
              {options.map((o) => {
                const on = o.id === scope
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setScope(o.id)}
                    className={cn(
                      "flex min-h-14 items-center gap-3 rounded-[14px] border-[1.5px] px-3 py-3 text-left transition-colors hover:border-foreground sm:px-3.5",
                      on ? "border-foreground bg-[#F1FFC2] text-[#111311] dark:bg-[#232B0A] dark:text-foreground" : "border-border bg-card",
                    )}
                  >
                    <span className="grid h-5 w-5 flex-none place-items-center rounded-full border-2 border-foreground">
                      <span className={cn("h-2.5 w-2.5 rounded-full", on ? "bg-foreground" : "bg-transparent")} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-semibold">{o.label}</span>
                      <span className="text-[11px] text-muted-foreground sm:text-xs">{o.sub}</span>
                    </span>
                    <span className="font-mono-num flex-none text-xs font-semibold sm:text-[13px]">{o.amount}</span>
                  </button>
                )
              })}
            </fieldset>
          )}

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <McSecondaryButton type="button" icon={closeIcon} onClick={() => handleOpenChange(false)} disabled={isLoading}>
              Cancelar
            </McSecondaryButton>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isLoading}
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#A3301A] py-0 pl-[9px] pr-[22px] text-[15px] font-medium text-white transition-colors hover:bg-[#8A2614] disabled:pointer-events-none disabled:opacity-60 sm:min-h-12 sm:flex-none"
            >
              <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-white text-[#A3301A] sm:h-[30px] sm:w-[30px]">
                {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} />}
              </span>
              {isLoading ? "Excluindo…" : ctaLabel}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3.5 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 text-center sm:px-6 sm:pb-[22px] sm:pt-7" role="status">
          <span className="grid h-[92px] w-[92px] place-items-center rounded-[28px] bg-[#FBE6E0] dark:bg-destructive/15 sm:h-24 sm:w-24">
            <svg width="72" height="72" viewBox="0 0 40 40" aria-hidden="true" className="overflow-visible">
              <g className="dl-paper">
                <rect x="16" y="6" width="8" height="10" rx="1" fill="#fff" stroke="#111311" strokeWidth="1.2" />
                <path d="M17.8 9h4.4M17.8 11.5h4.4" stroke="#C8C8BE" strokeWidth="1" />
              </g>
              <g className="dl-bump">{trashBody}</g>
              <g className="dl-lidclose" style={{ animationDelay: ".15s" }}>
                {trashLid}
              </g>
            </svg>
          </span>
          <div className="sc-rise" style={{ animationDelay: ".5s" }}>
            <McModalTitle className="m-0 text-xl font-semibold tracking-[-0.03em] sm:text-[21px]">{doneTitle}</McModalTitle>
            <p className="mt-1.5 text-[13px] leading-[1.45] text-muted-foreground">{doneText}</p>
          </div>

          {balanceAfter !== undefined && (
            <div className="sc-rise flex w-full items-center justify-between gap-2.5 rounded-xl bg-[#F7F7F2] px-3 py-2.5 dark:bg-muted" style={{ animationDelay: ".6s" }}>
              <span className="eyebrow !text-[10px]">Saldo do mês</span>
              <span className="font-mono-num text-sm font-bold">{signed(balanceAfter)}</span>
            </div>
          )}

          <div className="sc-rise flex w-full gap-2" style={{ animationDelay: ".7s" }}>
            <McSecondaryButton
              type="button"
              disabled={isUndoing}
              onClick={handleUndo}
              icon={
                isUndoing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                  </svg>
                )
              }
              className="min-h-[52px] sm:min-h-12"
            >
              Desfazer
            </McSecondaryButton>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              disabled={isUndoing}
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-foreground py-0 pl-[9px] pr-[22px] text-[15px] font-medium text-background transition-colors hover:bg-foreground/85 disabled:opacity-60 sm:min-h-12"
            >
              <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-lime text-[#111311] sm:h-[30px] sm:w-[30px]">{checkIcon}</span>
              Voltar ao extrato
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
