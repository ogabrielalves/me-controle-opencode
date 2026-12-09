"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { PageType } from "@/components/app-header"

const icon = {
  home: (
    <>
      <rect x="3" y="3" width="7" height="8" rx="2" />
      <rect x="14" y="3" width="7" height="5" rx="2" />
      <rect x="14" y="12" width="7" height="9" rx="2" />
      <rect x="3" y="15" width="7" height="6" rx="2" />
    </>
  ),
  extrato: <path d="M7 3v18M3 7l4-4 4 4M17 21V3M13 17l4 4 4-4" />,
  bot: <path d="M21 3L3 10.5l7 2.5 2.5 7zM10 13l11-10" />,
  mais: <path d="M4 7h16M4 12h16M4 17h10" />,
}

function Tab({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-14 flex-1 flex-col items-center justify-center gap-[3px] text-[11px] font-medium outline-none transition-colors",
        active ? "text-white" : "text-[#A9AEA4] hover:text-white",
      )}
    >
      <span
        className={cn(
          "grid h-7 w-11 place-items-center rounded-full transition-colors",
          active && "bg-lime text-[#111311]",
        )}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {children}
        </svg>
      </span>
      {label}
    </button>
  )
}

export function BottomNav({
  currentPage,
  onPageChange,
  onAddTransaction,
}: {
  currentPage: PageType
  onPageChange: (page: PageType) => void
  onAddTransaction: () => void
}) {
  const moreActive =
    currentPage === "more" || currentPage === "recurrences" || currentPage === "reports" || currentPage === "admin"

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-[100] px-3 md:hidden"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}
      aria-label="Menu principal"
    >
      <div className="mx-auto flex max-w-[460px] items-center rounded-[26px] bg-[#111311] p-1.5 shadow-[0_12px_30px_rgba(17,19,17,0.28)]">
        <Tab active={currentPage === "dashboard"} label="Início" onClick={() => onPageChange("dashboard")}>
          {icon.home}
        </Tab>
        <Tab active={currentPage === "transactions"} label="Extrato" onClick={() => onPageChange("transactions")}>
          {icon.extrato}
        </Tab>
        <button
          type="button"
          onClick={onAddTransaction}
          aria-label="Nova transação"
          className="-mt-[30px] mx-1 grid h-[58px] w-[58px] flex-none place-items-center rounded-[20px] border-4 border-background bg-lime text-[#111311] shadow-[0_8px_20px_rgba(17,19,17,0.25)] transition-transform active:scale-95"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <Tab active={currentPage === "integrations"} label="Bot" onClick={() => onPageChange("integrations")}>
          {icon.bot}
        </Tab>
        <Tab active={moreActive} label="Mais" onClick={() => onPageChange("more")}>
          {icon.mais}
        </Tab>
      </div>
    </nav>
  )
}
