"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useTheme } from "next-themes"
import { useAuth } from "@/lib/auth-context"
import { fetchExpenses, fetchRecurring } from "@/lib/services/expense-service"
import { formatToBRL } from "@/lib/currency"
import { categoryLabels, type CategoryKey } from "@/constants/categoryLabels"
import { categoryColor } from "@/components/category-icon"
import type { Expense } from "@/app/types/expenses"
import type { PageType } from "@/components/app-header"

const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

const itemClass =
  "flex min-h-[58px] w-full items-center gap-3.5 border-0 border-b border-border/60 bg-card px-3.5 text-left text-[15px] font-medium text-foreground last:border-b-0 hover:bg-muted/50"

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-muted-foreground/70" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

function Ico({ children, dark, lime }: { children: ReactNode; dark?: boolean; lime?: boolean }) {
  return (
    <span
      className={[
        "grid h-9 w-9 flex-none place-items-center rounded-[11px]",
        dark
          ? "bg-foreground text-lime dark:bg-lime dark:text-[#111311]"
          : lime
            ? "bg-[#F1FFC2] text-[#111311] dark:bg-[#232B0A] dark:text-foreground"
            : "bg-muted",
      ].join(" ")}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </span>
  )
}

export function MorePage({
  userName,
  isAdmin,
  onGoToPage,
  onConfigureSalary,
  onChangePassword,
  onLogout,
}: {
  userName?: string
  isAdmin: boolean
  onGoToPage: (page: PageType) => void
  onConfigureSalary: () => void
  onChangePassword: () => void
  onLogout: () => void
}) {
  const { user } = useAuth()
  const { theme, setTheme } = useTheme()
  const [transactions, setTransactions] = useState<Expense[]>([])
  const [salary, setSalary] = useState<number | null>(null)
  const [activeRecurring, setActiveRecurring] = useState<number | null>(null)

  const now = new Date()

  // Quantas recorrências estão ativas (o número aparece ao lado do item no menu)
  useEffect(() => {
    if (!user?.id) return
    let alive = true
    fetchRecurring(user.id)
      .then((list) => {
        if (alive) setActiveRecurring(list.filter((r) => r.status === "ativa" || r.status === "encerrando").length)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    let alive = true
    Promise.all([
      fetchExpenses(user.id, now.getFullYear(), now.getMonth() + 1),
      fetch(`/api/salary?userId=${user.id}`).then((r) => r.json()),
    ])
      .then(([data, salaryRes]) => {
        if (!alive) return
        setTransactions(data.expenses || [])
        setSalary(Number(salaryRes?.salary || 0))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const cats = useMemo(() => {
    const by: Record<string, number> = {}
    for (const t of transactions) {
      if (t.type !== "expense") continue
      by[t.category] = (by[t.category] || 0) + Number(t.amount || 0)
    }
    return Object.entries(by)
      .map(([key, amount]) => ({ key, amount, name: categoryLabels[key as CategoryKey] || key }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8)
  }, [transactions])

  const initials = useMemo(() => {
    const parts = (userName || "").trim().split(/\s+/).filter(Boolean)
    if (!parts.length) return "MC"
    return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ""}`.toUpperCase()
  }, [userName])

  const isDark = theme === "dark"

  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-[18px] pb-4">
      <h1 className="mc-rise m-0 text-[32px] font-semibold tracking-[-0.045em]">Mais</h1>

      <section
        aria-label="Perfil"
        className="mc-rise flex items-center gap-3.5 rounded-[22px] bg-[#111311] p-[18px] text-white"
        style={{ animationDelay: "60ms" }}
      >
        <span className="font-mono-num grid h-14 w-14 flex-none place-items-center rounded-full bg-lime text-lg font-bold text-[#111311]">
          {initials}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-lg font-semibold">{userName || "Usuário"}</span>
          {isAdmin ? (
            <span className="inline-flex self-start rounded-full bg-lime/15 px-2 py-[3px] text-[11px] font-semibold text-lime">
              Administrador
            </span>
          ) : null}
        </span>
        <button
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-label="Alternar tema escuro"
          className="grid h-11 w-11 flex-none place-items-center rounded-full border border-white/20 bg-transparent text-white"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {isDark ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </>
            ) : (
              <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
            )}
          </svg>
        </button>
      </section>

      <div className="mc-rise flex flex-col gap-2" style={{ animationDelay: "100ms" }}>
        <span className="eyebrow px-1">Conta</span>
        <nav aria-label="Conta" className="overflow-hidden rounded-[18px] border bg-card">
          <button type="button" className={itemClass} onClick={() => onGoToPage("reports")}>
            <Ico>
              <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
            </Ico>
            <span className="flex-1">Relatórios</span>
            <Chevron />
          </button>
          <button type="button" className={itemClass} onClick={() => onGoToPage("recurrences")}>
            <Ico lime>
              <path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" />
            </Ico>
            <span className="flex-1">Recorrências</span>
            {activeRecurring !== null && activeRecurring > 0 ? (
              <span className="font-mono-num text-xs text-muted-foreground">
                {activeRecurring} {activeRecurring === 1 ? "ativa" : "ativas"}
              </span>
            ) : null}
            <Chevron />
          </button>
          <button type="button" className={itemClass} onClick={onConfigureSalary}>
            <Ico>
              <path d="M3 8h15a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 8l11-4 2 4M16 14h2" />
            </Ico>
            <span className="flex-1">Configurar salário</span>
            {salary === 0 ? (
              <span className="font-mono-num rounded-full border border-[#D9F27A] bg-[#F1FFC2] px-2 py-[3px] text-[11px] text-[#111311] dark:border-lime/30 dark:bg-lime/10 dark:text-foreground">
                pendente
              </span>
            ) : null}
            <Chevron />
          </button>
          <button type="button" className={itemClass} onClick={onChangePassword}>
            <Ico>
              <rect x="5" y="11" width="14" height="10" rx="2.5" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </Ico>
            <span className="flex-1">Trocar senha</span>
            <Chevron />
          </button>
          <button type="button" className={itemClass} onClick={() => onGoToPage("integrations")}>
            <Ico>
              <path d="M21 3L3 10.5l7 2.5 2.5 7zM10 13l11-10" />
            </Ico>
            <span className="flex-1">Integrações</span>
            <Chevron />
          </button>
        </nav>
      </div>

      {isAdmin ? (
        <div className="mc-rise flex flex-col gap-2" style={{ animationDelay: "140ms" }}>
          <span className="eyebrow px-1">Admin</span>
          <nav aria-label="Admin" className="overflow-hidden rounded-[18px] border bg-card">
            <button type="button" className={itemClass} onClick={() => onGoToPage("admin")}>
              <Ico dark>
                <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
                <path d="M9 12l2 2 4-4" />
              </Ico>
              <span className="flex-1">Usuários</span>
              <Chevron />
            </button>
          </nav>
        </div>
      ) : null}

      {cats.length > 0 ? (
        <div className="mc-rise flex flex-col gap-2" style={{ animationDelay: "180ms" }}>
          <span className="eyebrow px-1">Categorias · {MONTHS_SHORT[now.getMonth()]}</span>
          <div className="overflow-hidden rounded-[18px] border bg-card">
            {cats.map((c) => (
              <button
                key={c.key}
                type="button"
                className={`${itemClass} !min-h-12 !text-sm`}
                onClick={() => {
                  onGoToPage("transactions")
                }}
              >
                <span className="h-[9px] w-[9px] flex-none rounded-full" style={{ background: categoryColor(c.key) }} />
                <span className="flex-1">{c.name}</span>
                <span className="font-mono-num text-[13px] font-semibold">{formatToBRL(c.amount)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onLogout}
        className="mc-rise flex min-h-[54px] items-center justify-center gap-2.5 rounded-[18px] border bg-card text-[15px] font-semibold text-destructive hover:bg-destructive/5"
        style={{ animationDelay: "220ms" }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" />
        </svg>
        Sair da conta
      </button>
    </div>
  )
}
