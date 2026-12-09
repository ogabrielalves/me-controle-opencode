"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { getSalary } from "@/lib/storage"
import { formatCurrencyInput, formatToBRL, parseCurrencyInput } from "@/lib/currency"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { updateUserSalary } from "@/lib/services/salary-service"
import {
  McModal,
  McModalClose,
  McModalTitle,
  McPrimaryButton,
  McSecondaryButton,
  checkIcon,
  closeIcon,
} from "@/components/ui/mc-modal"

interface SalaryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSalarySaved?: () => void
}

const UNLOCKS = [
  "Saldo disponível real no mês",
  "% do salário já comprometido",
  "Indicador de déficit com base na renda",
]

export function SalaryModal({ open, onOpenChange, onSalarySaved }: SalaryModalProps) {
  const [salaryValue, setSalaryValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()

  const { user, login } = useAuth()
  const userId = user?.id

  useEffect(() => {
    if (!open) return
    const currentSalary = getSalary()
    setSalaryValue(currentSalary > 0 ? formatToBRL(currentSalary) : "")
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return

    const amount = parseCurrencyInput(salaryValue)
    if (amount <= 0) {
      toast({
        title: "Erro",
        description: "O salário deve ser maior que zero.",
        variant: "destructive",
      })
      return
    }

    if (!userId) {
      toast({
        title: "Erro",
        description: "Usuário não encontrado.",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)
    try {
      await updateUserSalary(userId, amount)

      toast({
        title: "Sucesso",
        description: `Salário ${formatToBRL(amount)} configurado.`,
        className: "bg-emerald-50 border-emerald-200 text-emerald-900",
      })

      const storedUser = localStorage.getItem("finance-user")
      if (storedUser) {
        const userObj = JSON.parse(storedUser)
        userObj.salary = amount
        localStorage.setItem("finance-user", JSON.stringify(userObj))
        login(userObj)
      }

      onSalarySaved?.()
      onOpenChange(false)
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error?.message || "Erro ao salvar salário.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // O campo guarda "R$ 1.234,56"; no layout só o número aparece depois do prefixo "R$"
  const displayValue = salaryValue.replace(/^R\$\s?/, "")

  return (
    <McModal open={open} onOpenChange={onOpenChange}>
      {/* Faixa ilustrada */}
      <div className="relative grid h-[150px] flex-none place-items-center overflow-hidden bg-[#111311] sm:h-[190px]">
        <svg width="260" height="170" viewBox="0 0 260 170" aria-hidden="true" className="max-h-full">
          <g className="ill-up-coin" style={{ animationDelay: "0s" }}>
            <circle cx="118" cy="52" r="13" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
            <text x="118" y="56" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="10" fontWeight="700" fill="#111311">R$</text>
          </g>
          <g className="ill-up-coin" style={{ animationDelay: ".9s" }}>
            <circle cx="146" cy="48" r="11" fill="#fff" stroke="#111311" strokeWidth="2" />
            <text x="146" y="52" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="9" fontWeight="700" fill="#111311">R$</text>
          </g>
          <g className="ill-up-coin" style={{ animationDelay: "1.8s" }}>
            <circle cx="132" cy="56" r="12" fill="#DDF56A" stroke="#111311" strokeWidth="2" />
            <text x="132" y="60" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="9" fontWeight="700" fill="#111311">R$</text>
          </g>
          <rect x="66" y="66" width="128" height="86" rx="16" fill="#F2F2EC" stroke="#111311" strokeWidth="2" />
          <path className="ill-flap" d="M66 82c0-9 7-16 16-16h96c9 0 16 7 16 16v4H66z" fill="#fff" stroke="#111311" strokeWidth="2" />
          <rect x="150" y="98" width="52" height="30" rx="10" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
          <circle cx="166" cy="113" r="5" fill="#111311" />
          <path d="M82 132h40M82 140h24" stroke="#C8C8BE" strokeWidth="3" strokeLinecap="round" />
          <path className="ill-spark" d="M214 52l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#CCFF00" />
          <path className="ill-spark" style={{ animationDelay: ".4s" }} d="M42 92l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff" />
        </svg>
        <McModalClose className="!absolute right-4 top-4 !m-0 !bg-white/10 !text-white hover:!bg-white/20" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="flex flex-col gap-[18px] px-[18px] pb-2 pt-6 sm:px-6">
          <div>
            <McModalTitle className="m-0 text-2xl font-semibold tracking-[-0.03em]">Configurar salário</McModalTitle>
            <p className="mt-1.5 text-sm leading-normal text-muted-foreground">
              Defina sua renda mensal pra o painel saber quanto ainda sobra no mês.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="salary" className="text-[13px] font-semibold">
              Salário mensal líquido
            </label>
            <div className="flex items-baseline gap-2.5 rounded-[18px] border border-input bg-[#F7F7F2] px-[18px] py-4 transition-[box-shadow,border-color] focus-within:border-foreground focus-within:shadow-[0_0_0_4px_rgba(204,255,0,0.55)] dark:bg-[#1D201B]">
              <span className="font-mono-num text-[22px] text-muted-foreground">R$</span>
              <input
                id="salary"
                value={displayValue}
                onChange={(e) => setSalaryValue(formatCurrencyInput(e.target.value))}
                inputMode="decimal"
                placeholder="0,00"
                required
                className="font-mono-num min-w-0 flex-1 border-0 bg-transparent p-0 text-[36px] font-semibold leading-none tracking-[-0.05em] text-foreground outline-none placeholder:text-muted-foreground/50 sm:text-[44px]"
              />
            </div>
            <span className="text-xs text-muted-foreground">Use o valor que cai na conta, já com descontos.</span>
          </div>

          <div className="flex flex-col gap-2.5 border-t border-dashed border-input pt-4">
            <span className="eyebrow">Isso libera no dashboard</span>
            {UNLOCKS.map((text) => (
              <span key={text} className="flex items-center gap-2.5 text-sm">
                <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-full bg-lime text-[#111311]">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                </span>
                {text}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
          <McSecondaryButton type="button" icon={closeIcon} disabled={isLoading} onClick={() => onOpenChange(false)}>
            Cancelar
          </McSecondaryButton>
          <McPrimaryButton
            type="submit"
            disabled={isLoading}
            icon={isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : checkIcon}
            className="flex-1 sm:flex-none"
          >
            {isLoading ? "Salvando…" : "Salvar salário"}
          </McPrimaryButton>
        </div>
      </form>
    </McModal>
  )
}
