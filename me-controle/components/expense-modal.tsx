"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { createExpense, createRecurringExpense, fetchExpenses, fetchMonthBalance } from "@/lib/services/expense-service"
import { expenseCategoryLabels, incomeCategoryLabels } from "@/constants/categoryLabels"
import { CategoryIcon } from "@/components/category-icon"
import { PaymentCardArt } from "@/components/payment-card-art"
import {
  RECURRENCE_END_COUNT,
  RecurrenceStep,
  defaultRecurrenceDay,
  recurrenceMonth,
  recurrenceSummary,
  type RecurrenceState,
} from "@/components/recurrence-step"
import { TransactionSuccessModal, type TransactionSuccessData } from "@/components/transaction-success-modal"
import {
  McModal,
  McModalClose,
  McModalTitle,
  McPrimaryButton,
  McSecondaryButton,
  arrowIcon,
  backIcon,
  closeIcon,
  plusIcon,
} from "@/components/ui/mc-modal"

interface ExpenseModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType?: "expense" | "income"
  /** Tipo de repetição já selecionado no passo 3. */
  defaultMode?: "single" | "recurring"
}

const PAYMENT_TYPES = [
  { value: "pix", label: "PIX" },
  { value: "credit", label: "Crédito" },
  { value: "debit", label: "Débito" },
  { value: "cash", label: "Dinheiro" },
] as const

const FALLBACK_RECENTS = ["Almoço", "Uber", "DAS", "Apartamento"]

function digitsToDisplay(digits: string): string {
  if (!digits) return ""
  const n = parseInt(digits, 10)
  if (isNaN(n)) return ""
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n / 100)
}

function brl(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

function isoLocal(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function formatDateBR(iso: string) {
  const [y, m, d] = iso.split("-")
  return y && m && d ? `${d}/${m}/${y}` : iso
}

const STEP_COPY: Record<number, { title: string; subtitle: string }> = {
  1: { title: "Nova transação", subtitle: "o quê, quanto e quando" },
  2: { title: "Categoria e pagamento", subtitle: "como classificar" },
  3: { title: "Repetição", subtitle: "esse lançamento se repete?" },
}

const fieldClass =
  "flex h-[52px] items-center gap-2.5 rounded-[14px] border border-input bg-card px-3.5 transition-[border-color,box-shadow] focus-within:border-foreground focus-within:shadow-[0_0_0_4px_rgba(204,255,0,0.55)]"
const fieldInput =
  "min-w-0 flex-1 border-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/80"
const chipClass =
  "min-h-9 whitespace-nowrap rounded-full border border-input bg-card px-3 text-[13px] font-medium text-foreground/80 transition-colors hover:border-foreground hover:text-foreground"

function initialRepeat(dateISO: string): RecurrenceState {
  return { mode: "single", installments: 10, frequency: "monthly", day: defaultRecurrenceDay("monthly", dateISO), end: "never" }
}

export function ExpenseModal({ open, onOpenChange, defaultType = "expense", defaultMode = "single" }: ExpenseModalProps) {
  const [step, setStep] = useState(1)
  const [txType, setTxType] = useState<"expense" | "income">(defaultType)
  const [name, setName] = useState("")
  const [amountDigits, setAmountDigits] = useState("")
  const [date, setDate] = useState(() => isoLocal(new Date()))
  const [category, setCategory] = useState("")
  const [paymentType, setPaymentType] = useState("")
  const [repeat, setRepeat] = useState<RecurrenceState>(() => initialRepeat(isoLocal(new Date())))
  const [isLoading, setIsLoading] = useState(false)
  const [recents, setRecents] = useState<string[]>(FALLBACK_RECENTS)

  const [success, setSuccess] = useState<TransactionSuccessData | null>(null)
  const [successOpen, setSuccessOpen] = useState(false)

  const router = useRouter()
  const { toast } = useToast()
  const { user } = useAuth()
  const scrollRef = useRef<HTMLDivElement>(null)

  const categoryOptions = useMemo(
    () =>
      Object.entries(txType === "income" ? incomeCategoryLabels : expenseCategoryLabels).map(([value, label]) => ({
        value,
        label,
      })),
    [txType],
  )

  const canInstall = txType === "expense" && paymentType === "credit"
  const amountDisplay = digitsToDisplay(amountDigits)
  const amountNumber = parseInt(amountDigits || "0", 10) / 100
  const totalSteps = 3
  const copy = STEP_COPY[step]
  const isOut = txType === "expense"
  const categoryLabel = categoryOptions.find((c) => c.value === category)?.label ?? ""
  const paymentName = PAYMENT_TYPES.find((p) => p.value === paymentType)?.label ?? ""

  const today = isoLocal(new Date())
  const yesterday = (() => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    return isoLocal(d)
  })()

  // Descrições recentes do usuário viram atalhos no passo 1
  useEffect(() => {
    if (!open || !user?.id) return
    let alive = true
    const now = new Date()
    fetchExpenses(user.id, now.getFullYear(), now.getMonth() + 1)
      .then((data: any) => {
        if (!alive) return
        const names: string[] = []
        for (const e of (data?.expenses || []) as Array<{ name: string }>) {
          const n = String(e.name || "").trim()
          if (n && !names.includes(n)) names.push(n)
          if (names.length >= 4) break
        }
        if (names.length) setRecents(names)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [open, user?.id])

  // Com o teclado aberto no celular, mantém o campo focado visível
  useEffect(() => {
    if (!open) return
    const vv = window.visualViewport
    if (!vv) return
    function onResize() {
      const el = document.activeElement as HTMLElement | null
      if (!el || !scrollRef.current?.contains(el)) return
      setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50)
    }
    vv.addEventListener("resize", onResize)
    return () => vv.removeEventListener("resize", onResize)
  }, [open])

  useEffect(() => {
    if (open) {
      setTxType(defaultType)
      setStep(1)
      setRepeat((r) => ({ ...r, mode: defaultMode }))
    }
  }, [open, defaultType, defaultMode])

  useEffect(() => {
    if (!canInstall && repeat.mode === "installments") setRepeat((r) => ({ ...r, mode: "single" }))
  }, [canInstall, repeat.mode])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })
  }, [step])

  function reset() {
    setStep(1)
    setTxType(defaultType)
    setName("")
    setAmountDigits("")
    setDate(isoLocal(new Date()))
    setCategory("")
    setPaymentType("")
    setRepeat(initialRepeat(isoLocal(new Date())))
  }

  function switchType(t: "expense" | "income") {
    setTxType(t)
    setCategory("")
    setPaymentType("")
    setRepeat((r) => ({ ...r, mode: "single" }))
  }

  function handleAmountChange(e: React.ChangeEvent<HTMLInputElement>) {
    setAmountDigits(e.target.value.replace(/\D/g, "").slice(0, 11))
  }

  function goToStep2() {
    if (!name.trim()) {
      toast({ title: "Informe uma descrição", variant: "destructive" })
      return
    }
    if (amountNumber <= 0) {
      toast({ title: "Informe um valor maior que zero", variant: "destructive" })
      return
    }
    setStep(2)
  }

  function handleStep2Continue() {
    if (!category) {
      toast({ title: "Selecione uma categoria", variant: "destructive" })
      return
    }
    if (txType === "expense" && !paymentType) {
      toast({ title: "Selecione a forma de pagamento", variant: "destructive" })
      return
    }
    setRepeat((r) => ({ ...r, day: defaultRecurrenceDay(r.frequency, date) }))
    setStep(3)
  }

  async function submit() {
    if (isLoading || !user?.id) return

    const isRecurring = repeat.mode === "recurring"
    const inst = repeat.mode === "installments" && canInstall ? repeat.installments : 1

    if (!Number.isInteger(inst) || inst < 1 || inst > 48) {
      toast({ title: "Parcelas deve ser entre 1 e 48", variant: "destructive" })
      return
    }

    setIsLoading(true)
    try {
      const balanceBefore = isRecurring ? undefined : await fetchMonthBalance(user.id, date)

      let installmentCount = 1
      if (isRecurring) {
        await createRecurringExpense({
          userId: user.id,
          type: txType,
          name: name.trim(),
          amount: amountNumber,
          paymentType: txType === "income" ? null : paymentType,
          category,
          date,
          frequency: repeat.frequency,
          day: repeat.day,
          month: repeat.frequency === "yearly" ? recurrenceMonth(date) : undefined,
          endAfter: repeat.end === "12x" ? RECURRENCE_END_COUNT : null,
        })
      } else {
        const result = await createExpense({
          userId: user.id,
          type: txType,
          name: name.trim(),
          amount: amountNumber,
          paymentType: txType === "income" ? null : paymentType,
          category,
          date,
          installments: inst,
        })

        if (!result.success) throw new Error(result.error ?? "Erro ao salvar")
        installmentCount = result.installmentCount > 1 ? result.installmentCount : 1
      }

      const balanceAfter = isRecurring ? undefined : await fetchMonthBalance(user.id, date)
      const hasBalance = balanceBefore !== undefined && balanceAfter !== undefined

      setSuccess({
        type: txType,
        name: name.trim(),
        amount: amountNumber,
        category,
        categoryLabel,
        paymentType: txType === "income" ? null : paymentType,
        paymentLabel: paymentName,
        date,
        installments: installmentCount,
        recurrence: isRecurring ? recurrenceSummary(repeat, date) : undefined,
        balanceBefore: hasBalance ? balanceBefore : undefined,
        balanceAfter: hasBalance ? balanceAfter : undefined,
      })
      setSuccessOpen(true)

      window.dispatchEvent(new Event("localStorageUpdate"))
      reset()
      onOpenChange(false)
    } catch (err: any) {
      toast({
        title: "Erro",
        description: err?.response?.data?.error ?? err?.message ?? "Tente novamente",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (step === 1) goToStep2()
    else if (step === 2) handleStep2Continue()
    else submit()
  }

  const isLast = step === totalSteps
  const ctaLabel =
    repeat.mode === "recurring"
      ? "Criar recorrência"
      : repeat.mode === "installments" && canInstall
        ? `Adicionar ${repeat.installments}×`
        : "Adicionar"
  const categoryName = categoryLabel || "Sem categoria"

  return (
    <>
    <TransactionSuccessModal
      open={successOpen}
      onOpenChange={setSuccessOpen}
      data={success}
      onAddAnother={() => {
        setSuccessOpen(false)
        onOpenChange(true)
      }}
      onViewStatement={() => {
        setSuccessOpen(false)
        router.push("/transacoes")
      }}
    />
    <McModal open={open} onOpenChange={onOpenChange} scrollRef={scrollRef}>
      {/* Cabeçalho */}
      <div className="flex items-start gap-3.5 px-[18px] pt-3 sm:px-6 sm:pt-6">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            aria-label={`Voltar ao passo ${step - 1}`}
            className="grid h-11 w-11 flex-none place-items-center rounded-full border border-input text-foreground hover:bg-muted"
          >
            {backIcon}
          </button>
        ) : (
          <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="hidden flex-none sm:block">
            <rect width="48" height="48" rx="15" className="fill-foreground" />
            <path d="M16 11h16v26l-2.7-1.8-2.6 1.8-2.7-1.8-2.7 1.8-2.6-1.8L16 37z" fill="none" stroke="#CCFF00" strokeWidth="1.8" strokeLinejoin="round" />
            <path className="mc-draw-sm" d="M20 17h8M20 21h8M20 25h4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        )}
        <div className="flex-1">
          <McModalTitle className="m-0 text-[22px] font-semibold tracking-[-0.03em]">{copy.title}</McModalTitle>
          <p className="mt-1 text-xs text-muted-foreground sm:text-[13px]">
            Passo <span className="font-mono-num">{step}</span> de <span className="font-mono-num">{totalSteps}</span> ·{" "}
            {copy.subtitle}
          </p>
        </div>
        <McModalClose />
      </div>

      {/* Progresso */}
      <div
        className="grid gap-1.5 px-[18px] pt-4 sm:px-6 sm:pt-[18px]"
        style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
        aria-hidden="true"
      >
        {Array.from({ length: totalSteps }, (_, i) => i + 1).map((s) => (
          <span
            key={s}
            className={cn(
              "h-1 rounded-full",
              s <= step ? "bg-foreground" : "bg-border",
              s === step && s > 1 ? "mc-fillbar" : "",
            )}
          />
        ))}
      </div>

      <form onSubmit={handleFormSubmit} className="flex flex-col">
        <div className="flex flex-col gap-[18px] px-[18px] pb-2 pt-[22px] sm:px-6">
          {/* Passo 1 — descrição, valor, data */}
          {step === 1 && (
            <>
              <div
                role="group"
                aria-label="Tipo de lançamento"
                className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1"
              >
                <button
                  type="button"
                  onClick={() => switchType("expense")}
                  aria-pressed={isOut}
                  className={cn(
                    "flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors",
                    isOut ? "bg-foreground text-background" : "text-foreground/70",
                  )}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M7 7l10 10M17 9v8H9" />
                  </svg>
                  Despesa
                </button>
                <button
                  type="button"
                  onClick={() => switchType("income")}
                  aria-pressed={!isOut}
                  className={cn(
                    "flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors",
                    !isOut ? "bg-[#1E7A3C] text-white" : "text-foreground/70",
                  )}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17 17L7 7M7 15V7h8" />
                  </svg>
                  Entrada
                </button>
              </div>

              <div
                className={cn(
                  "flex flex-col gap-1.5 rounded-[18px] px-[18px] pb-4 pt-[18px] transition-colors",
                  isOut ? "bg-muted" : "bg-[#E3F3E8] dark:bg-[#12301F]",
                )}
              >
                <label
                  htmlFor="tx-amount"
                  className={cn("eyebrow", !isOut && "!text-[#17612F] dark:!text-[#5AD69B]")}
                >
                  Valor *
                </label>
                <div className="flex items-baseline gap-2">
                  <span
                    className={cn(
                      "font-mono-num text-[22px] font-medium",
                      isOut ? "text-muted-foreground" : "text-[#17612F] dark:text-[#5AD69B]",
                    )}
                  >
                    {isOut ? "−" : "+"}R$
                  </span>
                  <input
                    id="tx-amount"
                    value={amountDisplay}
                    onChange={handleAmountChange}
                    onFocus={(e) => {
                      const len = e.target.value.length
                      e.target.setSelectionRange(len, len)
                    }}
                    placeholder="0,00"
                    inputMode="numeric"
                    autoComplete="off"
                    className={cn(
                      "font-mono-num min-w-0 flex-1 border-0 bg-transparent p-0 text-[44px] font-semibold leading-none tracking-[-0.05em] outline-none placeholder:text-muted-foreground/50 sm:text-5xl",
                      isOut ? "text-foreground" : "text-[#17612F] dark:text-[#5AD69B]",
                    )}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="tx-name" className="text-[13px] font-semibold">
                  Descrição <span className="font-normal text-muted-foreground">*</span>
                </label>
                <div className={fieldClass}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-muted-foreground" aria-hidden="true">
                    <path d="M4 7h16M4 12h10M4 17h7" />
                  </svg>
                  <input
                    id="tx-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Mercado, Salário, Uber…"
                    autoComplete="off"
                    className={fieldInput}
                  />
                </div>
                <div className="-mx-[18px] flex items-center gap-1.5 overflow-x-auto px-[18px] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                  <span className="eyebrow mr-0.5 flex-none">recentes</span>
                  {recents.map((r) => (
                    <button key={r} type="button" onClick={() => setName(r)} className={chipClass}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="tx-date" className="text-[13px] font-semibold">
                  Data <span className="font-normal text-muted-foreground">*</span>
                </label>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  <div className={cn(fieldClass, "min-w-[160px] flex-1")}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-muted-foreground" aria-hidden="true">
                      <rect x="3" y="5" width="18" height="16" rx="3" />
                      <path d="M3 10h18M8 3v4M16 3v4" />
                    </svg>
                    <input
                      id="tx-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      aria-label={`Data: ${formatDateBR(date)}`}
                      className={cn(fieldInput, "font-mono-num")}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDate(today)}
                    className={cn(
                      chipClass,
                      "min-h-[52px] rounded-[14px]",
                      date === today && "border-foreground bg-foreground text-background hover:text-background",
                    )}
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => setDate(yesterday)}
                    className={cn(
                      chipClass,
                      "min-h-[52px] rounded-[14px]",
                      date === yesterday && "border-foreground bg-foreground text-background hover:text-background",
                    )}
                  >
                    Ontem
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Passo 2 — categoria e pagamento */}
          {step === 2 && (
            <>
              <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
                <legend className="mb-2.5 p-0 text-[13px] font-semibold">Categoria</legend>
                <div className="grid max-h-[272px] grid-cols-4 gap-2 overflow-y-auto pr-0.5">
                  {categoryOptions.map((opt) => {
                    const on = opt.value === category
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCategory(opt.value)}
                        aria-pressed={on}
                        className={cn(
                          "flex min-h-[76px] flex-col items-center justify-center gap-[7px] rounded-[14px] border px-1 py-2 text-xs font-medium transition-[transform,border-color] hover:-translate-y-px hover:border-foreground",
                          on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground/85",
                        )}
                      >
                        {on ? (
                          <span className="grid h-[30px] w-[30px] place-items-center rounded-[9px] bg-lime text-[#111311]">
                            <CategoryIcon
                              category={opt.value}
                              className="!h-[30px] !w-[30px] !bg-transparent !text-[#111311]"
                              iconClassName="!h-4 !w-4"
                            />
                          </span>
                        ) : (
                          <CategoryIcon category={opt.value} className="!h-[30px] !w-[30px] !rounded-[9px]" iconClassName="!h-4 !w-4" />
                        )}
                        <span className="max-w-full truncate">{opt.label}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              {txType === "expense" && (
                <fieldset className="m-0 border-0 p-0">
                  <legend className="mb-2.5 p-0 text-[13px] font-semibold">Pagamento</legend>
                  <div className="grid grid-cols-4 gap-2">
                    {PAYMENT_TYPES.map((pt) => {
                      const on = pt.value === paymentType
                      return (
                        <button
                          key={pt.value}
                          type="button"
                          onClick={() => setPaymentType(pt.value)}
                          aria-pressed={on}
                          className={cn(
                            "flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[14px] border px-1 py-2.5 text-[13px] font-medium text-[#111311] transition-[transform,border-color] hover:-translate-y-px hover:border-foreground",
                            on ? "border-[#111311] bg-lime" : "border-border bg-card text-foreground",
                          )}
                        >
                          <PaymentCardArt type={pt.value} />
                          {pt.label}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              )}

              {/* Resumo estilo recibo */}
              <div>
                <div className="mc-print flex flex-col gap-2 rounded-t-[14px] bg-[#F7F7F2] px-4 pb-3 pt-3.5 text-[#111311] dark:bg-[#1D201B] dark:text-[#F2F2EC]">
                  <span className="eyebrow">Resumo</span>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[15px] font-semibold">{name || "Sem descrição"}</span>
                    <span className="font-mono-num text-xl font-semibold tracking-[-0.03em]">
                      {isOut ? "−" : "+"}
                      {brl(amountNumber)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-[#D2D2C8] pt-2 text-xs text-muted-foreground dark:border-[#3A3D37]">
                    <span>
                      {categoryName}
                      {paymentName ? ` · ${paymentName}` : ""}
                    </span>
                    <span className="font-mono-num">{formatDateBR(date)}</span>
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className="-mt-px h-2.5 text-[#F7F7F2] dark:text-[#1D201B]"
                  style={{
                    background:
                      "linear-gradient(135deg, currentColor 50%, transparent 50%) 0 0 / 14px 10px repeat-x, linear-gradient(225deg, currentColor 50%, transparent 50%) 0 0 / 14px 10px repeat-x",
                  }}
                />
              </div>
            </>
          )}

          {/* Passo 3 — repetição: única, parcelada ou recorrente */}
          {step === 3 && (
            <RecurrenceStep state={repeat} onChange={setRepeat} amount={amountNumber} dateISO={date} canInstall={canInstall} />
          )}
        </div>

        {/* Ações */}
        <div className="flex items-center justify-end gap-2 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
          <McSecondaryButton
            type="button"
            disabled={isLoading}
            icon={step === 1 ? closeIcon : backIcon}
            onClick={() => (step === 1 ? onOpenChange(false) : setStep((s) => s - 1))}
            className="min-h-12"
          >
            {step === 1 ? "Cancelar" : "Voltar"}
          </McSecondaryButton>
          <McPrimaryButton
            type="submit"
            disabled={isLoading}
            icon={isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : isLast ? plusIcon : arrowIcon}
            className="flex-1 sm:flex-none"
          >
            {isLoading ? "Salvando…" : isLast ? ctaLabel : "Próximo"}
          </McPrimaryButton>
        </div>
      </form>
    </McModal>
    </>
  )
}
