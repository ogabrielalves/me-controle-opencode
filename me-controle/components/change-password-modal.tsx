"use client"

import type React from "react"

import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/lib/auth-context"
import { Loader2 } from "lucide-react"
import {
  McModal,
  McModalClose,
  McModalTitle,
  McPrimaryButton,
  McSecondaryButton,
  closeIcon,
} from "@/components/ui/mc-modal"

interface ChangePasswordModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const STRENGTH_COLORS = ["#E3E3DA", "#FFB09C", "#F5C84C", "#DDF56A", "#CCFF00"]
const STRENGTH_LABELS = ["—", "fraca", "razoável", "boa", "forte"]

function PasswordField({
  id,
  label,
  value,
  onChange,
  show,
  onToggle,
  autoComplete,
  toggleLabel,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  onToggle: () => void
  autoComplete: string
  toggleLabel: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
      </label>
      <div className="flex h-[52px] items-center gap-2.5 rounded-[14px] border border-input bg-card pl-3.5 pr-1 transition-[border-color,box-shadow] focus-within:border-foreground focus-within:shadow-[0_0_0_4px_rgba(204,255,0,0.55)]">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="font-mono-num min-w-0 flex-1 border-0 bg-transparent text-[15px] font-medium tracking-[0.04em] text-foreground outline-none"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={`${show ? "Ocultar" : "Mostrar"} ${toggleLabel}`}
          className="grid h-11 w-11 place-items-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            {show ? <path d="M3 3l18 18" /> : null}
          </svg>
        </button>
      </div>
    </div>
  )
}

export function ChangePasswordModal({ open, onOpenChange }: ChangePasswordModalProps) {
  const { user } = useAuth()
  const { toast } = useToast()

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const resetForm = () => {
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setShowCurrent(false)
    setShowNew(false)
    setShowConfirm(false)
  }

  const handleClose = (next: boolean) => {
    if (!next) resetForm()
    onOpenChange(next)
  }

  let score = 0
  if (newPassword.length >= 6) score++
  if (newPassword.length >= 10) score++
  if (/\d/.test(newPassword) && /[a-zA-Z]/.test(newPassword)) score++
  if (/[^a-zA-Z0-9]/.test(newPassword) || /[A-Z]/.test(newPassword)) score++
  if (!newPassword) score = 0

  const rules = [
    { ok: newPassword.length >= 6, text: "Pelo menos 6 caracteres" },
    { ok: !!newPassword && newPassword === confirmPassword, text: "As duas senhas são iguais" },
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({ title: "Erro", description: "Todos os campos são obrigatórios.", variant: "destructive" })
      return
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Erro", description: "As senhas não coincidem.", variant: "destructive" })
      return
    }
    if (newPassword.length < 6) {
      toast({ title: "Erro", description: "A nova senha deve ter pelo menos 6 caracteres.", variant: "destructive" })
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user?.id, currentPassword, newPassword }),
        cache: "no-store",
      })

      const contentType = response.headers.get("content-type") || ""
      if (!contentType.includes("application/json")) {
        throw new Error("Formato de resposta inválido do servidor")
      }

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Erro ao trocar senha")

      toast({
        title: "Sucesso",
        description: "Senha alterada com sucesso.",
        className: "bg-emerald-50 border-emerald-200 text-emerald-900",
      })
      resetForm()
      onOpenChange(false)
    } catch (error) {
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao trocar senha",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <McModal open={open} onOpenChange={handleClose}>
      <div className="flex items-start gap-4 px-[18px] pt-3 sm:px-6 sm:pt-6">
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" className="flex-none">
          <circle className="ill-glow" cx="32" cy="38" r="26" fill="#CCFF00" opacity=".35" />
          <path className="ill-shackle" d="M22 30V22a10 10 0 0 1 20 0v8" fill="none" strokeWidth="4" strokeLinecap="round" stroke="currentColor" />
          <rect x="15" y="29" width="34" height="27" rx="8" className="fill-foreground" />
          <circle cx="32" cy="40" r="4" fill="#CCFF00" />
          <path d="M32 43v6" stroke="#CCFF00" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <div className="flex-1 pt-1.5">
          <McModalTitle className="m-0 text-[22px] font-semibold tracking-[-0.03em]">Alterar senha</McModalTitle>
          <p className="mt-1 text-[13px] leading-[1.45] text-muted-foreground">Digite a senha atual e escolha uma nova.</p>
        </div>
        <McModalClose />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="flex flex-col gap-4 px-[18px] pb-2 pt-[22px] sm:px-6">
          <PasswordField
            id="current-password"
            label="Senha atual"
            value={currentPassword}
            onChange={setCurrentPassword}
            show={showCurrent}
            onToggle={() => setShowCurrent((v) => !v)}
            autoComplete="current-password"
            toggleLabel="senha atual"
          />

          <div className="border-t border-dashed border-input" />

          <div className="flex flex-col gap-2">
            <PasswordField
              id="new-password"
              label="Nova senha"
              value={newPassword}
              onChange={setNewPassword}
              show={showNew}
              onToggle={() => setShowNew((v) => !v)}
              autoComplete="new-password"
              toggleLabel="nova senha"
            />
            <div className="mt-0.5 grid grid-cols-4 gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="h-[5px] rounded-full transition-colors duration-300"
                  style={{ background: i < score ? STRENGTH_COLORS[score] : "#E3E3DA" }}
                />
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              Força: <span className="font-semibold text-foreground">{STRENGTH_LABELS[score]}</span>
            </span>
          </div>

          <PasswordField
            id="confirm-password"
            label="Confirmar nova senha"
            value={confirmPassword}
            onChange={setConfirmPassword}
            show={showConfirm}
            onToggle={() => setShowConfirm((v) => !v)}
            autoComplete="new-password"
            toggleLabel="confirmação"
          />

          <ul className="m-0 flex list-none flex-col gap-2 rounded-[14px] bg-[#F7F7F2] px-3.5 py-3 dark:bg-[#1D201B]">
            {rules.map((r) => (
              <li
                key={r.text}
                className={`flex items-center gap-2.5 text-[13px] ${r.ok ? "text-foreground" : "text-muted-foreground"}`}
              >
                <span
                  className={`box-border grid h-5 w-5 place-items-center rounded-full border ${r.ok ? "border-[#111311] bg-lime" : "border-[#C8C8BE] bg-white dark:border-[#3A3D37] dark:bg-transparent"}`}
                >
                  <svg
                    width="11"
                    height="11"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#111311"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ opacity: r.ok ? 1 : 0 }}
                  >
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                </span>
                {r.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-end gap-2 px-[18px] pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
          <McSecondaryButton type="button" icon={closeIcon} disabled={isLoading} onClick={() => handleClose(false)}>
            Cancelar
          </McSecondaryButton>
          <McPrimaryButton
            type="submit"
            disabled={isLoading}
            icon={
              isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="8" cy="15" r="4" />
                  <path d="M11 12l9-9M17 6l3 3" />
                </svg>
              )
            }
            className="flex-1 sm:flex-none"
          >
            {isLoading ? "Alterando…" : "Alterar senha"}
          </McPrimaryButton>
        </div>
      </form>
    </McModal>
  )
}
