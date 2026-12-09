"use client"

import { useState } from "react"
import { LoginForm } from "./login-form"
import { RegisterForm } from "./register-form"
import { AuthLogo, AuthScene, AuthSceneMobile } from "./auth-illustration"

export function AuthPage() {
  const [isLogin, setIsLogin] = useState(true)

  return (
    <div className="flex min-h-svh w-full flex-col overflow-hidden bg-[#F7F7F2] text-[#111311] dark:bg-[#111311] dark:text-[#F2F2EC] sm:flex-row sm:flex-wrap">
      {/* Faixa de ilustração (celular) */}
      <div className="relative h-[clamp(220px,34svh,360px)] flex-none sm:hidden" aria-hidden="true">
        <AuthSceneMobile />
        <div className="absolute left-5 top-5">
          <AuthLogo size={48} bordered />
        </div>
      </div>

      <section className="relative z-[1] flex flex-1 flex-col gap-8 px-6 pb-7 pt-2 sm:max-w-[560px] sm:flex-[1_1_400px] sm:gap-12 sm:px-[clamp(24px,6vw,88px)] sm:pb-9 sm:pt-10">
        <a href="/" aria-label="Me Controle" className="hidden items-center gap-3 self-start no-underline sm:inline-flex">
          <AuthLogo size={44} />
          <span className="text-base font-semibold tracking-[-0.02em]">Me Controle</span>
        </a>

        <div className="flex flex-1 flex-col justify-center sm:max-w-[380px]">
          {isLogin ? (
            <LoginForm onSwitchToRegister={() => setIsLogin(false)} />
          ) : (
            <RegisterForm onSwitchToLogin={() => setIsLogin(true)} />
          )}
        </div>

        <p className="m-0 text-center text-sm text-[#5D6159] dark:text-[#A9AEA4] sm:text-left">
          {isLogin ? "Não tem conta? " : "Já tem conta? "}
          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="font-semibold text-[#111311] underline decoration-[#CCFF00] decoration-[3px] underline-offset-4 dark:text-[#F2F2EC]"
          >
            {isLogin ? "Criar conta" : "Entrar"}
          </button>
        </p>
      </section>

      {/* Ilustração (desktop) */}
      <div className="relative hidden min-h-[560px] min-w-0 flex-[1.5_1_520px] self-stretch overflow-hidden sm:block" aria-hidden="true">
        <AuthScene />
      </div>
    </div>
  )
}
