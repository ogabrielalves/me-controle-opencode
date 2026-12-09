"use client"

import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/lib/auth-context"
import { Loader2 } from "lucide-react"

interface RegisterFormProps {
  onSwitchToLogin: () => void
}

const svgProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#5D6159",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
}

const STRENGTH_COLORS = ["#E3E3DA", "#FFB09C", "#F5C84C", "#DDF56A", "#CCFF00"]
const STRENGTH_LABELS = ["—", "fraca", "razoável", "boa", "forte"]

function Dot() {
  return (
    <span className="ml-1.5 inline-block h-[11px] w-[11px] rounded-full bg-[#CCFF00] shadow-[0_0_0_2px_#111311] dark:shadow-[0_0_0_2px_#F2F2EC]" />
  )
}

function ProgressBars({ step }: { step: 1 | 2 }) {
  return (
    <div className="mc-rise flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">Criar conta</span>
        <span className="font-mono-num text-xs text-[#5D6159] dark:text-[#A9AEA4]">
          passo <span className="font-semibold text-[#111311] dark:text-[#F2F2EC]">{step}</span> de 2
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
        <span className={`h-1 rounded-full bg-[#111311] dark:bg-[#CCFF00] ${step === 1 ? "ill-fillbar" : ""}`} />
        <span
          className={`h-1 rounded-full ${step === 2 ? "ill-fillbar bg-[#111311] dark:bg-[#CCFF00]" : "bg-[#DCDCD2] dark:bg-[#3A3D37]"}`}
        />
      </div>
    </div>
  )
}

function ArrowButton({
  children,
  icon,
  type = "button",
  onClick,
  disabled,
  loading,
}: {
  children: string
  icon: "arrow" | "check"
  type?: "button" | "submit"
  onClick?: () => void
  disabled?: boolean
  loading?: boolean
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="auth-btn inline-flex min-h-[52px] items-center justify-center gap-3 rounded-full bg-[#111311] pl-[26px] pr-2.5 text-[15px] font-semibold text-white transition-[transform,background] hover:-translate-y-px hover:bg-[#2A2D28] disabled:opacity-60 dark:bg-[#CCFF00] dark:text-[#111311] dark:hover:bg-[#DDF56A]"
    >
      {children}
      <span className="arr grid h-[34px] w-[34px] place-items-center rounded-full bg-[#CCFF00] text-[#111311] dark:bg-[#111311] dark:text-[#CCFF00]">
        {loading ? (
          <Loader2 className="h-[15px] w-[15px] animate-spin" />
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={icon === "arrow" ? "M5 12h14M13 6l6 6-6 6" : "M5 12l5 5 9-10"} />
          </svg>
        )}
      </span>
    </button>
  )
}

function EyeButton({ shown, onClick, label }: { shown: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-11 w-11 place-items-center rounded-[10px] text-[#5D6159] hover:bg-black/5"
    >
      <svg {...svgProps} stroke="currentColor">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        {shown ? <path d="M3 3l18 18" /> : null}
      </svg>
    </button>
  )
}

export function RegisterForm({ onSwitchToLogin: _onSwitchToLogin }: RegisterFormProps) {
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [show1, setShow1] = useState(false)
  const [show2, setShow2] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const { login } = useAuth()
  const { toast } = useToast()

  let score = 0
  if (password.length >= 6) score++
  if (password.length >= 10) score++
  if (/\d/.test(password) && /[a-zA-Z]/.test(password)) score++
  if (/[^a-zA-Z0-9]/.test(password) || /[A-Z]/.test(password)) score++
  if (!password) score = 0

  const rules = [
    { ok: password.length >= 6, text: "Pelo menos 6 caracteres" },
    { ok: !!password && password === confirmPassword, text: "As duas senhas são iguais" },
  ]

  const goNext = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim()) {
      toast({ title: "Erro", description: "Informe nome e e-mail para continuar.", variant: "destructive" })
      return
    }
    setStep(2)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return
    setIsLoading(true)

    try {
      if (!name || !email || !password || !confirmPassword) {
        throw new Error("Todos os campos são obrigatórios")
      }

      if (password !== confirmPassword) throw new Error("As senhas não coincidem")
      if (password.length < 6) throw new Error("A senha deve ter pelo menos 6 caracteres")

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
        cache: "no-store",
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Erro ao criar conta")
      if (!data.user) throw new Error("Dados de usuário inválidos")

      login(data.user)
      toast({ title: "Sucesso", description: "Conta criada com sucesso." })
    } catch (error) {
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao criar conta",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-7 sm:gap-8">
        <ProgressBars step={1} />

        <div className="mc-rise" style={{ animationDelay: "60ms" }}>
          <h1 className="m-0 text-[clamp(36px,4.5vw,50px)] font-bold leading-[.98] tracking-[-0.05em]">
            Comece pelo
            <br />
            básico
            <Dot />
          </h1>
          <p className="mt-3.5 text-[15px] leading-normal text-[#5D6159] dark:text-[#A9AEA4]">
            Como podemos te chamar e qual e-mail você vai usar para entrar.
          </p>
        </div>

        <form onSubmit={goNext} className="mc-rise flex flex-col gap-[26px]" style={{ animationDelay: "120ms" }}>
          <div className="flex flex-col gap-1">
            <label htmlFor="name" className="text-[13px] font-semibold">
              Nome
            </label>
            <div className="uline">
              <svg {...svgProps}>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0" />
              </svg>
              <input
                id="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                required
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="text-[13px] font-semibold">
              E-mail
            </label>
            <div className="uline">
              <svg {...svgProps}>
                <rect x="3" y="5" width="18" height="14" rx="3" />
                <path d="M4 7l8 6 8-6" />
              </svg>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
                required
              />
            </div>
          </div>
          <div className="mt-1.5 flex sm:block">
            <div className="flex-1 sm:flex-none [&>button]:w-full sm:[&>button]:w-auto">
              <ArrowButton type="submit" icon="arrow">
                Continuar
              </ArrowButton>
            </div>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-[22px] sm:gap-[26px]">
      <ProgressBars step={2} />

      <div className="mc-rise" style={{ animationDelay: "60ms" }}>
        <h1 className="m-0 text-[clamp(36px,4.5vw,50px)] font-bold leading-[.98] tracking-[-0.05em]">
          Agora, uma
          <br />
          senha forte
          <Dot />
        </h1>
      </div>

      <div
        className="mc-rise flex items-center gap-3 rounded-[14px] border border-[#E3E3DA] bg-white py-2.5 pl-3 pr-2.5 dark:border-[#2A2D28] dark:bg-[#1A1D19]"
        style={{ animationDelay: "90ms" }}
      >
        <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-[#CCFF00]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#111311" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12l5 5 9-10" />
          </svg>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-xs text-[#5D6159] dark:text-[#A9AEA4]">Nome e e-mail confirmados</span>
          <span className="font-mono-num truncate text-[13px]">{email}</span>
        </span>
        <button
          type="button"
          onClick={() => setStep(1)}
          className="inline-flex min-h-11 items-center rounded-[10px] px-2.5 text-[13px] font-medium"
        >
          Alterar
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mc-rise flex flex-col gap-[22px]" style={{ animationDelay: "120ms" }}>
        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-[13px] font-semibold">
            Senha
          </label>
          <div className="uline">
            <svg {...svgProps}>
              <rect x="5" y="11" width="14" height="10" rx="2.5" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <input
              id="password"
              type={show1 ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
              required
              disabled={isLoading}
            />
            <EyeButton shown={show1} onClick={() => setShow1((v) => !v)} label={show1 ? "Ocultar senha" : "Mostrar senha"} />
          </div>
          <div className="mt-2.5 grid grid-cols-4 gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="h-[5px] rounded-full transition-colors duration-300"
                style={{ background: i < score ? STRENGTH_COLORS[score] : "#E3E3DA" }}
              />
            ))}
          </div>
          <span className="mt-1 text-xs text-[#5D6159] dark:text-[#A9AEA4]">
            Força: <span className="font-semibold text-[#111311] dark:text-[#F2F2EC]">{STRENGTH_LABELS[score]}</span>
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="confirmPassword" className="text-[13px] font-semibold">
            Confirmar senha
          </label>
          <div className="uline">
            <svg {...svgProps}>
              <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <input
              id="confirmPassword"
              type={show2 ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a senha"
              required
              disabled={isLoading}
            />
            <EyeButton
              shown={show2}
              onClick={() => setShow2((v) => !v)}
              label={show2 ? "Ocultar confirmação" : "Mostrar confirmação"}
            />
          </div>
        </div>

        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rules.map((r) => (
            <li
              key={r.text}
              className={`flex items-center gap-2.5 text-[13px] ${r.ok ? "text-[#111311] dark:text-[#F2F2EC]" : "text-[#5D6159] dark:text-[#A9AEA4]"}`}
            >
              <span
                className={`box-border grid h-5 w-5 place-items-center rounded-full border ${r.ok ? "border-[#111311] bg-[#CCFF00]" : "border-[#C8C8BE] bg-white dark:border-[#3A3D37] dark:bg-transparent"}`}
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

        <div className="mt-1 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setStep(1)}
            disabled={isLoading}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-full border border-[#DCDCD2] bg-white pl-4 pr-5 text-[15px] font-medium text-[#111311] hover:bg-[#F2F2EC] dark:border-[#3A3D37] dark:bg-transparent dark:text-[#F2F2EC] dark:hover:bg-white/5"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            Voltar
          </button>
          <ArrowButton type="submit" icon="check" disabled={isLoading} loading={isLoading}>
            Criar conta
          </ArrowButton>
        </div>
      </form>
    </div>
  )
}
