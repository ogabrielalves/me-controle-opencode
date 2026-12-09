"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { KeyRound, LogOut, Moon, Plus, Settings2, ShieldCheck, Sun, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Drawer, DrawerContent } from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type PageType = "dashboard" | "transactions" | "recurrences" | "reports" | "integrations" | "admin" | "more"

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
]

export function AppHeader({
  title,
  currentPage,
  userName,
  userEmail,
  isAdmin,
  selectedMonth,
  selectedYear,
  onMonthChange,
  onYearChange,
  onAddTransaction,
  onConfigureSalary,
  onChangePassword,
  onGoToAdmin,
  onLogout,
  onSearch,
}: {
  title: string
  currentPage: PageType
  userName?: string
  userEmail?: string
  isAdmin?: boolean
  selectedMonth: number
  selectedYear: number
  onMonthChange: (month: number) => void
  onYearChange: (year: number) => void
  onAddTransaction: () => void
  onConfigureSalary: () => void
  onChangePassword: () => void
  onGoToAdmin: () => void
  onLogout: () => void
  onSearch?: (term: string) => void
}) {
  const { theme, setTheme } = useTheme()
  const isDark = theme === "dark"
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const years = useMemo(() => {
    const base = new Date().getFullYear()
    return Array.from({ length: 7 }, (_, i) => base - 3 + i)
  }, [])

  const initials = useMemo(() => {
    const name = (userName || "").trim()
    if (!name) return "MC"
    const parts = name.split(/\s+/).filter(Boolean)
    const first = parts[0]?.[0] ?? "M"
    const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : ""
    return `${first}${last}`.toUpperCase()
  }, [userName])

  const showPeriod = currentPage === "dashboard"

  function handleMenuAction(action: () => void) {
    setUserMenuOpen(false)
    setTimeout(action, 150)
  }

  return (
    <header
      className={[
        "z-[100] pt-[env(safe-area-inset-top)]",
        currentPage === "dashboard"
          ? "sticky top-0 border-b border-border bg-background/95 backdrop-blur-md md:static md:border-0 md:bg-transparent md:px-[clamp(16px,3vw,36px)] md:pt-[18px] md:backdrop-blur-none"
          : "hidden",
      ].join(" ")}
    >
      <div className="mx-auto w-full max-w-[1200px]">
        {/* Desktop: barra superior */}
        <div className="hidden items-center gap-3 md:flex">
          <form
            className="mx-auto flex h-11 min-w-0 flex-[0_1_460px] items-center gap-2.5 rounded-xl border bg-card pl-3.5 pr-3 text-muted-foreground"
            onSubmit={(e) => {
              e.preventDefault()
              onSearch?.(searchTerm.trim())
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar lançamento, categoria, valor…"
              aria-label="Buscar"
              className="min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className="font-mono-num rounded-md border bg-sidebar px-1.5 py-0.5 text-[11px] text-muted-foreground">
              Ctrl K
            </kbd>
          </form>

          <button
            type="button"
            aria-label="Notificações, 1 nova"
            className="relative grid h-11 w-11 place-items-center rounded-xl border border-input bg-card text-foreground hover:bg-muted"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" />
            </svg>
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="absolute right-2.5 top-[9px]">
              <circle className="mc-ping2" cx="5" cy="5" r="3" fill="#CCFF00" />
              <circle cx="5" cy="5" r="3.5" fill="#CCFF00" stroke="#111311" strokeWidth="1.2" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label="Alternar tema escuro"
            title="Alternar tema"
            className="grid h-11 w-11 place-items-center rounded-xl border border-input bg-card text-foreground hover:bg-muted"
          >
            {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Menu do usuário"
                className="flex h-12 items-center gap-2.5 border-0 bg-transparent pl-1 pr-2.5 text-foreground"
              >
                <span className="font-mono-num grid h-10 w-10 place-items-center rounded-xl bg-foreground text-[13px] font-semibold text-lime">
                  {initials}
                </span>
                <span className="flex flex-col items-start gap-0.5">
                  <span className="text-sm font-semibold">{userName || "Usuário"}</span>
                  <span className="text-xs text-muted-foreground">{isAdmin ? "Admin" : "Conta pessoal"}</span>
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-56">
              <DropdownMenuLabel className="font-normal">
                <p className="truncate text-sm font-semibold text-foreground">{userName || "Usuário"}</p>
                {userEmail ? <p className="truncate text-xs text-muted-foreground">{userEmail}</p> : null}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onConfigureSalary} className="cursor-pointer">
                <Settings2 className="mr-2 h-4 w-4" />
                Configurar salário
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onChangePassword} className="cursor-pointer">
                <KeyRound className="mr-2 h-4 w-4" />
                Trocar senha
              </DropdownMenuItem>
              {isAdmin ? (
                <DropdownMenuItem onClick={onGoToAdmin} className="cursor-pointer">
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  Admin
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onLogout}
                className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sair da conta
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Mobile header */}
        <div className="flex md:hidden h-14 items-center justify-between pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <h1 className="truncate pr-2 text-[19px] font-semibold tracking-[-0.03em] text-foreground">{title}</h1>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-input bg-card text-foreground hover:bg-muted"
              aria-label="Alternar tema"
              title="Alternar tema"
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            <Button
              type="button"
              onClick={onAddTransaction}
              className="h-11 pl-2 pr-4"
            >
              <span className="grid h-[28px] w-[28px] place-items-center rounded-full bg-lime text-[#111311]">
                <Plus className="h-3.5 w-3.5" strokeWidth={2.8} />
              </span>
              Nova
            </Button>

            <button
              type="button"
              onClick={() => setUserMenuOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-full bg-foreground font-mono-num text-[12px] font-semibold text-lime active:scale-95 transition-transform"
              aria-label="Menu do usuário"
            >
              {initials}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile period selector */}
      {showPeriod ? (
        <div className="md:hidden border-t border-border/70 bg-background">
          <div className="mx-auto max-w-[1400px] py-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-6">
            <div className="flex w-full items-center justify-center rounded-full border border-input bg-card p-1">
              <Select value={String(selectedMonth)} onValueChange={(v) => onMonthChange(Number(v))}>
                <SelectTrigger className="h-10 flex-1 rounded-full border-0 bg-transparent text-[16px]">
                  <SelectValue placeholder="Mês" />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((label, index) => (
                    <SelectItem key={label} value={String(index)}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="mx-1 h-6 w-px bg-border/70" aria-hidden="true" />

              <Select value={String(selectedYear)} onValueChange={(v) => onYearChange(Number(v))}>
                <SelectTrigger className="h-10 w-[120px] rounded-full border-0 bg-transparent text-[16px]">
                  <SelectValue placeholder="Ano" />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={String(year)}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile user menu drawer */}
      <Drawer open={userMenuOpen} onOpenChange={setUserMenuOpen}>
        <DrawerContent className="rounded-t-[26px] border-0 bg-card pb-[env(safe-area-inset-bottom)]">
          {/* User info header */}
          <div className="flex items-center justify-between px-5 pb-4 pt-5">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-foreground font-mono-num text-[14px] font-semibold text-lime">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-foreground truncate">{userName || "Usuário"}</p>
                {userEmail ? (
                  <p className="text-xs text-muted-foreground truncate">{userEmail}</p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUserMenuOpen(false)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-muted text-foreground/80 transition-colors hover:bg-muted/70 active:brightness-[0.92]"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="h-px bg-border/70 mx-5" />

          {/* Menu items */}
          <nav className="px-3 py-3 space-y-1">
            <button
              type="button"
              onClick={() => handleMenuAction(onConfigureSalary)}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted active:bg-muted/80"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                <Settings2 className="h-4 w-4" />
              </span>
              Configurar salário
            </button>

            <button
              type="button"
              onClick={() => handleMenuAction(onChangePassword)}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted active:bg-muted/80"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                <KeyRound className="h-4 w-4" />
              </span>
              Trocar senha
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => handleMenuAction(onGoToAdmin)}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted active:bg-muted/80"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                Admin
              </button>
            ) : null}
          </nav>

          <div className="h-px bg-border/70 mx-5" />

          <div className="px-3 py-3">
            <button
              type="button"
              onClick={() => handleMenuAction(onLogout)}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 active:bg-destructive/15"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive">
                <LogOut className="h-4 w-4" />
              </span>
              Sair da conta
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    </header>
  )
}
