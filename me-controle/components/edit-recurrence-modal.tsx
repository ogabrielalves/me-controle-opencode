"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import {
  RECURRENCE_END_COUNT,
  RecurrenceStep,
  type RecurrenceState,
} from "@/components/recurrence-step"
import {
  McModal,
  McModalClose,
  McModalTitle,
  McPrimaryButton,
  McSecondaryButton,
  checkIcon,
  closeIcon,
} from "@/components/ui/mc-modal"
import { patchRecurringExpense, type RecurringItem } from "@/lib/services/expense-service"

interface EditRecurrenceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  item: RecurringItem
  onSaved: () => void | Promise<void>
}

const fieldClass =
  "flex h-[52px] items-center gap-2.5 rounded-[14px] border border-input bg-card px-3.5 transition-[border-color,box-shadow] focus-within:border-foreground focus-within:shadow-[0_0_0_4px_rgba(204,255,0,0.55)]"

function isoLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function digitsToDisplay(digits: string): string {
  if (!digits) return ""
  const n = parseInt(digits, 10)
  if (isNaN(n)) return ""
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n / 100)
}

function stateOf(item: RecurringItem): RecurrenceState {
  return {
    mode: "recurring",
    installments: 10,
    frequency: item.frequency,
    day: item.day,
    end: item.endAfter === null ? "never" : "12x",
  }
}

export function EditRecurrenceModal({ open, onOpenChange, userId, item, onSaved }: EditRecurrenceModalProps) {
  const [name, setName] = useState(item.name)
  const [amountDigits, setAmountDigits] = useState(String(Math.round(item.amount * 100)))
  const [repeat, setRepeat] = useState<RecurrenceState>(() => stateOf(item))
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const isIncome = item.type === "income"
  const amount = parseInt(amountDigits || "0", 10) / 100

  // Ao abrir (ou trocar de recorrência) volta aos valores salvos
  useEffect(() => {
    if (!open) return
    setName(item.name)
    setAmountDigits(String(Math.round(item.amount * 100)))
    setRepeat(stateOf(item))
  }, [open, item])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return

    if (!name.trim()) {
      toast({ title: "Informe uma descrição", variant: "destructive" })
      return
    }
    if (amount <= 0) {
      toast({ title: "Informe um valor maior que zero", variant: "destructive" })
      return
    }

    // "Nunca" remove o limite; "Após 12×" mantém o limite que já existia ou conta 12 a partir de agora
    const endAfter =
      repeat.end === "never" ? null : item.endAfter !== null ? item.endAfter : item.generatedCount + RECURRENCE_END_COUNT

    setSaving(true)
    try {
      await patchRecurringExpense(userId, item.id, {
        action: "edit",
        name: name.trim(),
        amount,
        frequency: repeat.frequency,
        day: repeat.day,
        month: repeat.frequency === "yearly" ? (item.month ?? new Date().getMonth() + 1) : undefined,
        endAfter,
      })
      toast({
        title: "Recorrência atualizada",
        description: "As próximas cobranças seguem a nova regra. O que já foi lançado não muda.",
        className: "bg-emerald-50 border-emerald-200 text-emerald-900",
      })
      await onSaved()
      onOpenChange(false)
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error?.response?.data?.error ?? "Não foi possível salvar.",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <McModal open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <div className="flex items-start gap-3.5 px-[18px] pt-3 sm:px-6 sm:pt-6">
        <div className="flex-1">
          <McModalTitle className="m-0 text-[22px] font-semibold tracking-[-0.03em]">Editar recorrência</McModalTitle>
          <p className="mt-1 text-xs text-muted-foreground sm:text-[13px]">Vale para as próximas cobranças.</p>
        </div>
        <McModalClose />
      </div>

      <form onSubmit={handleSave} className="flex flex-col">
        <div className="flex flex-col gap-[18px] px-[18px] pb-2 pt-[22px] sm:px-6">
          <div className="flex flex-col gap-1.5 rounded-[18px] bg-muted px-[18px] pb-4 pt-[18px]">
            <label htmlFor="rec-amount" className="eyebrow">
              Valor *
            </label>
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-[22px] font-medium text-muted-foreground">{isIncome ? "+" : "−"}R$</span>
              <input
                id="rec-amount"
                value={digitsToDisplay(amountDigits)}
                onChange={(e) => setAmountDigits(e.target.value.replace(/\D/g, "").slice(0, 11))}
                placeholder="0,00"
                inputMode="numeric"
                autoComplete="off"
                className="font-mono-num min-w-0 flex-1 border-0 bg-transparent p-0 text-[44px] font-semibold leading-none tracking-[-0.05em] outline-none placeholder:text-muted-foreground/50 sm:text-5xl"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="rec-name" className="text-[13px] font-semibold">
              Descrição <span className="font-normal text-muted-foreground">*</span>
            </label>
            <div className={fieldClass}>
              <input
                id="rec-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="off"
                className="min-w-0 flex-1 border-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/80"
              />
            </div>
          </div>

          <RecurrenceStep
            state={repeat}
            onChange={setRepeat}
            amount={amount}
            dateISO={isoLocal(new Date())}
            canInstall={false}
            hideModes
            yearlyMonth={item.month ?? undefined}
          />
        </div>

        <div className="flex items-center justify-end gap-2 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
          <McSecondaryButton type="button" disabled={saving} icon={closeIcon} onClick={() => onOpenChange(false)} className="min-h-12">
            Cancelar
          </McSecondaryButton>
          <McPrimaryButton
            type="submit"
            disabled={saving}
            icon={saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : checkIcon}
            className="flex-1 sm:flex-none"
          >
            {saving ? "Salvando…" : "Salvar alterações"}
          </McPrimaryButton>
        </div>
      </form>
    </McModal>
  )
}
