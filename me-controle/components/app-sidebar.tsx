"use client"

import type { ReactNode } from "react"
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@/components/ui/sidebar"

type PageId = "dashboard" | "transactions" | "recurrences" | "reports" | "integrations" | "admin" | "more"

interface AppSidebarProps {
  currentPage: string
  onPageChange: (page: PageId) => void
  onAddExpense: () => void
  onConfigureSalary: () => void
  onChangePassword: () => void
  onCategoryClick?: (category: string) => void
  onLogout?: () => void
  selectedMonth?: number
  selectedYear?: number
  refreshTrigger?: number
  isAdmin: boolean
  userName?: string
  userEmail?: string
}

const navBase =
  "flex h-[var(--row)] w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm font-medium text-foreground/85 transition-colors hover:bg-muted hover:text-foreground"
const navOn = "!bg-foreground !text-background hover:!bg-foreground/90"

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      {children}
    </svg>
  )
}

function NavButton({
  active,
  onClick,
  children,
  icon,
}: {
  active?: boolean
  onClick: () => void
  children: ReactNode
  icon: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`${navBase} ${active ? `${navOn} [&>svg]:text-lime` : ""}`}
    >
      {icon}
      {children}
    </button>
  )
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="eyebrow block px-3 pb-[var(--eb)]">{children}</span>
}

export function AppSidebar({
  currentPage,
  onPageChange,
  onAddExpense,
  onConfigureSalary,
  onChangePassword,
  onCategoryClick,
  onLogout,
  selectedMonth,
  selectedYear,
  refreshTrigger,
  isAdmin,
  userName,
}: AppSidebarProps) {

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-border bg-sidebar text-sidebar-foreground"
      style={
        {
          "--row": "clamp(30px, 4.7svh, 40px)",
          "--catrow": "clamp(26px, 3.6svh, 34px)",
          "--gap": "clamp(8px, 2.2svh, 22px)",
          "--eb": "clamp(2px, 0.9svh, 8px)",
        } as React.CSSProperties
      }
    >
      <SidebarHeader className="px-3.5 pb-0 pt-[clamp(10px,2.4svh,20px)]">
        <button
          type="button"
          onClick={() => onPageChange("dashboard")}
          className="flex items-center gap-2.5 px-2 py-0.5 text-left"
        >
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
            <rect width="34" height="34" rx="10" className="fill-foreground" />
            <path
              className="mc-draw"
              d="M8 23V12l5.5 6.5L17 14l3.5 4.5L26 12v11"
              fill="none"
              stroke="#CCFF00"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[15px] font-semibold tracking-[-0.02em]">Me Controle</span>
            <span className="font-mono-num text-[11px] text-muted-foreground">livro-caixa pessoal</span>
          </span>
        </button>

      </SidebarHeader>

      <SidebarContent className="gap-[var(--gap)] !overflow-hidden px-3.5 pb-2 pt-[var(--gap)]">
        <nav aria-label="Navegação" className="flex flex-none flex-col gap-0.5">
          <Eyebrow>Navegação</Eyebrow>
          <NavButton
            active={currentPage === "dashboard"}
            onClick={() => onPageChange("dashboard")}
            icon={
              <Icon>
                <rect x="3" y="3" width="7" height="8" rx="2" />
                <rect x="14" y="3" width="7" height="5" rx="2" />
                <rect x="14" y="12" width="7" height="9" rx="2" />
                <rect x="3" y="15" width="7" height="6" rx="2" />
              </Icon>
            }
          >
            Dashboard
          </NavButton>
          <NavButton
            active={currentPage === "transactions"}
            onClick={() => onPageChange("transactions")}
            icon={
              <Icon>
                <path d="M7 3v18M3 7l4-4 4 4M17 21V3M13 17l4 4 4-4" />
              </Icon>
            }
          >
            Transações
          </NavButton>
          <NavButton
            active={currentPage === "recurrences"}
            onClick={() => onPageChange("recurrences")}
            icon={
              <Icon>
                <path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" />
              </Icon>
            }
          >
            Recorrências
          </NavButton>
          <NavButton
            active={currentPage === "reports"}
            onClick={() => onPageChange("reports")}
            icon={
              <Icon>
                <path d="M12 3a9 9 0 1 0 9 9h-9z" />
                <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
              </Icon>
            }
          >
            Relatórios
          </NavButton>
          <NavButton
            active={currentPage === "integrations"}
            onClick={() => onPageChange("integrations")}
            icon={
              <Icon>
                <path d="M21 3L3 10.5l7 2.5 2.5 7zM10 13l11-10" />
              </Icon>
            }
          >
            Integrações
          </NavButton>
        </nav>

        <nav aria-label="Ações rápidas" className="flex flex-none flex-col gap-0.5">
          <Eyebrow>Ações rápidas</Eyebrow>
          <NavButton
            onClick={onAddExpense}
            icon={
              <Icon>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v8M8 12h8" />
              </Icon>
            }
          >
            Adicionar transação
          </NavButton>
          <NavButton
            onClick={onConfigureSalary}
            icon={
              <Icon>
                <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
                <circle cx="16" cy="7" r="2" />
                <circle cx="10" cy="17" r="2" />
              </Icon>
            }
          >
            Configurar salário
          </NavButton>
          <NavButton
            onClick={onChangePassword}
            icon={
              <Icon>
                <rect x="5" y="11" width="14" height="10" rx="2.5" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </Icon>
            }
          >
            Trocar senha
          </NavButton>
        </nav>

        {isAdmin ? (
          <nav aria-label="Administração" className="flex flex-none flex-col gap-0.5">
            <Eyebrow>Admin</Eyebrow>
            <NavButton
              active={currentPage === "admin"}
              onClick={() => onPageChange("admin")}
              icon={
                <Icon>
                  <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
                  <path d="M9 12l2 2 4-4" />
                </Icon>
              }
            >
              Usuários
            </NavButton>
          </nav>
        ) : null}
      </SidebarContent>

      <SidebarFooter className="mt-auto flex-none px-3.5 pb-[clamp(10px,2.2svh,16px)] pt-2">
        <div className="flex flex-col gap-2 rounded-2xl border border-[#D9F27A] bg-[#F1FFC2] p-3.5 text-[#111311] dark:border-lime/30 dark:bg-lime/10 dark:text-foreground">
          <span className="text-[13px] font-semibold">Lance pelo Telegram</span>
          <span className="text-xs leading-[1.45] text-[#3A3D37] dark:text-muted-foreground">
            “almoço 30 no crédito” e pronto.
          </span>
          <button
            type="button"
            onClick={() => onPageChange("integrations")}
            className="self-start text-xs font-semibold hover:underline"
          >
            Abrir bot →
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
