"use client"

import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/lib/auth-context"
import { Loader2 } from "lucide-react"

interface LoginFormProps {
  onSwitchToRegister?: () => void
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

export function LoginForm({ onSwitchToRegister: _onSwitchToRegister }: LoginFormProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const { login } = useAuth()
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return
    setIsLoading(true)

    try {
      if (!email || !password) throw new Error("Email e senha são obrigatórios")

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        cache: "no-store",
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Erro ao fazer login")
      if (!data.user) throw new Error("Dados de usuário inválidos")

      login(data.user)
      toast({ title: "Sucesso", description: "Login realizado com sucesso." })
    } catch (error) {
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Erro ao fazer login",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-7 sm:gap-9">
      <div className="mc-rise">
        <p className="eyebrow m-0 mb-2.5">Boas-vindas ao</p>
        <h1 className="m-0 text-[clamp(40px,5vw,56px)] font-bold leading-[.95] tracking-[-0.05em]">
          Me Controle
          <span className="ml-1.5 inline-block h-3 w-3 rounded-full bg-[#CCFF00] shadow-[0_0_0_2px_#111311] dark:shadow-[0_0_0_2px_#F2F2EC]" />
        </h1>
        <p className="mt-3.5 hidden text-[15px] leading-normal text-[#5D6159] dark:text-[#A9AEA4] sm:block">
          Seu livro-caixa pessoal. Entre para ver para onde o dinheiro foi este mês.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mc-rise flex flex-col gap-5 sm:gap-[26px]" style={{ animationDelay: "120ms" }}>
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
              disabled={isLoading}
            />
          </div>
        </div>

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
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              className="grid h-11 w-11 place-items-center rounded-[10px] text-[#5D6159] hover:bg-black/5"
            >
              <svg {...svgProps} stroke="currentColor">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword ? <path d="M3 3l18 18" /> : null}
              </svg>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="auth-btn inline-flex min-h-[52px] items-center justify-between gap-3 self-stretch rounded-full bg-[#111311] pl-6 pr-2.5 text-[15px] font-semibold text-white transition-[transform,background] hover:-translate-y-px hover:bg-[#2A2D28] disabled:opacity-60 dark:bg-[#CCFF00] dark:text-[#111311] dark:hover:bg-[#DDF56A] sm:min-h-[52px] sm:justify-center sm:self-start"
        >
          Entrar
          <span className="arr grid h-[34px] w-[34px] place-items-center rounded-full bg-[#CCFF00] text-[#111311] dark:bg-[#111311] dark:text-[#CCFF00]">
            {isLoading ? (
              <Loader2 className="h-[15px] w-[15px] animate-spin" />
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            )}
          </span>
        </button>
      </form>
    </div>
  )
}
