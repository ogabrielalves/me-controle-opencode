import type { CSSProperties, ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Bloco "fantasma" com brilho que passa, usado enquanto os dados carregam. */
export function Ghost({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={cn("ghost rounded-lg", className)} style={style} />
}

function GhostCard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-[20px] border bg-card", className)}>{children}</div>
}

function Busy({ children, label = "Carregando" }: { children: ReactNode; label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="w-full">
      {children}
    </div>
  )
}

function GhostRow({ wide = false }: { wide?: boolean }) {
  return (
    <div className="flex items-center gap-3.5 py-2.5">
      <Ghost className="h-[38px] w-[38px] flex-none rounded-[11px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Ghost className={cn("h-3.5 rounded-md", wide ? "w-2/5" : "w-1/2")} />
        <Ghost className="h-3 w-1/4 rounded-md" />
      </div>
      <Ghost className="h-3.5 w-20 rounded-md" />
    </div>
  )
}

/** Dashboard: desktop (≥ 768px) e celular. */
export function DashboardSkeleton() {
  return (
    <Busy label="Carregando dashboard">
      {/* Desktop */}
      <div className="mx-auto hidden w-full max-w-[1200px] flex-col gap-5 md:flex">
        <div className="flex items-end justify-between gap-4 pt-1.5">
          <div className="flex flex-col gap-3">
            <Ghost className="h-4 w-36 rounded-md" />
            <Ghost className="h-9 w-[420px] max-w-full rounded-lg" />
            <Ghost className="h-3.5 w-52 rounded-md" />
          </div>
          <Ghost className="h-12 w-44 rounded-[14px]" />
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <GhostCard key={i} className="grid grid-cols-[48px_minmax(0,1fr)] gap-3.5 p-[18px]">
              <Ghost className="h-12 w-12 rounded-[14px]" />
              <div className="flex flex-col gap-2.5">
                <Ghost className="h-3.5 w-24 rounded-md" />
                <Ghost className="h-6 w-36 rounded-md" />
                <div className="flex items-end justify-between">
                  <Ghost className="h-5 w-20 rounded-full" />
                  <Ghost className="h-8 w-24 rounded-md" />
                </div>
              </div>
            </GhostCard>
          ))}
        </div>

        <div className="flex flex-wrap items-stretch gap-4">
          <GhostCard className="flex min-w-0 flex-[1.75_1_520px] flex-col gap-4 px-[22px] pb-[18px] pt-[22px]">
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-2">
                <Ghost className="h-4 w-36 rounded-md" />
                <Ghost className="h-3 w-56 rounded-md" />
              </div>
              <Ghost className="h-10 w-40 rounded-[10px]" />
            </div>
            <Ghost className="h-[250px] w-full rounded-xl" />
          </GhostCard>
          <GhostCard className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-[22px]">
            <Ghost className="h-4 w-32 rounded-md" />
            {Array.from({ length: 5 }).map((_, i) => (
              <GhostRow key={i} />
            ))}
          </GhostCard>
        </div>

        <div className="flex flex-wrap items-stretch gap-4">
          <GhostCard className="flex min-w-0 flex-[1.75_1_520px] flex-col gap-1 p-[22px]">
            <Ghost className="mb-2 h-4 w-40 rounded-md" />
            {Array.from({ length: 5 }).map((_, i) => (
              <GhostRow key={i} wide />
            ))}
          </GhostCard>
          <GhostCard className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 p-[22px]">
            <Ghost className="h-4 w-32 rounded-md" />
            <div className="flex items-center gap-5">
              <Ghost className="h-32 w-32 flex-none rounded-full" />
              <div className="flex flex-1 flex-col gap-3">
                <Ghost className="h-3.5 w-full rounded-md" />
                <Ghost className="h-3.5 w-full rounded-md" />
                <Ghost className="h-3.5 w-full rounded-md" />
              </div>
            </div>
            <Ghost className="mt-auto h-14 w-full rounded-[14px]" />
          </GhostCard>
        </div>
      </div>

      {/* Celular */}
      <div className="flex w-full flex-col gap-4 md:hidden">
        <div className="ghost-dark overflow-hidden rounded-3xl">
          <div className="flex flex-col gap-3 p-5">
            <Ghost className="h-3 w-24 rounded-md" />
            <Ghost className="h-8 w-48 rounded-md" />
            <Ghost className="h-6 w-28 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-px">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-2 p-4">
                <Ghost className="h-3 w-16 rounded-md" />
                <Ghost className="h-5 w-24 rounded-md" />
              </div>
            ))}
          </div>
        </div>
        <Ghost className="h-14 w-full rounded-2xl" />
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Ghost key={i} className="h-[76px] rounded-2xl" />
          ))}
        </div>
        <GhostCard className="flex flex-col gap-3 p-4">
          <Ghost className="h-4 w-32 rounded-md" />
          <Ghost className="h-[220px] w-full rounded-xl" />
        </GhostCard>
        <GhostCard className="flex flex-col p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <GhostRow key={i} />
          ))}
        </GhostCard>
      </div>
    </Busy>
  )
}

/** Lista de lançamentos (extrato). */
export function TransactionsListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando lançamentos" className="px-3.5 py-2 md:px-[22px]">
      {Array.from({ length: rows }).map((_, i) => (
        <GhostRow key={i} wide />
      ))}
    </div>
  )
}

/** Relatórios. */
export function ReportsSkeleton() {
  return (
    <Busy label="Carregando relatórios">
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 sm:gap-5">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-3">
            <Ghost className="h-3 w-32 rounded-md" />
            <Ghost className="h-9 w-56 rounded-lg" />
            <Ghost className="hidden h-3.5 w-72 rounded-md sm:block" />
          </div>
          <Ghost className="h-11 w-32 rounded-full" />
        </div>
        <div className="ghost-dark flex flex-wrap overflow-hidden rounded-[24px]">
          <div className="flex flex-[1_1_360px] items-center gap-6 p-6">
            <Ghost className="hidden h-[132px] w-[132px] flex-none rounded-full sm:block" />
            <div className="flex flex-col gap-3">
              <Ghost className="h-3 w-24 rounded-md" />
              <Ghost className="h-9 w-52 rounded-md" />
              <Ghost className="h-3.5 w-44 rounded-md" />
            </div>
          </div>
          <div className="grid flex-[1_1_520px] grid-cols-2 gap-px sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-2 p-5">
                <Ghost className="h-3 w-20 rounded-md" />
                <Ghost className="h-5 w-24 rounded-md" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,520px),1fr))] gap-4 sm:gap-5">
          {Array.from({ length: 2 }).map((_, i) => (
            <GhostCard key={i} className="flex flex-col gap-4 p-[22px]">
              <Ghost className="h-5 w-40 rounded-md" />
              <Ghost className="h-[240px] w-full rounded-xl" />
            </GhostCard>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,460px),1fr))] gap-4 sm:gap-5">
          {Array.from({ length: 2 }).map((_, i) => (
            <GhostCard key={i} className="flex flex-col p-[22px]">
              <Ghost className="mb-3 h-5 w-44 rounded-md" />
              {Array.from({ length: 5 }).map((_, j) => (
                <GhostRow key={j} />
              ))}
            </GhostCard>
          ))}
        </div>
      </div>
    </Busy>
  )
}

/** Tela inteira enquanto a sessão é verificada: menu + conteúdo fantasma. */
export function AppShellSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando" className="flex min-h-svh w-full">
      <aside className="hidden w-[14.5rem] flex-none flex-col gap-6 border-r bg-sidebar px-3.5 py-5 md:flex">
        <div className="flex items-center gap-2.5 px-2">
          <Ghost className="h-[34px] w-[34px] rounded-[10px]" />
          <div className="flex flex-col gap-1.5">
            <Ghost className="h-3.5 w-24 rounded-md" />
            <Ghost className="h-2.5 w-28 rounded-md" />
          </div>
        </div>
        {[4, 3, 1].map((n, g) => (
          <div key={g} className="flex flex-col gap-2">
            <Ghost className="mx-3 mb-1 h-2.5 w-20 rounded-md" />
            {Array.from({ length: n }).map((_, i) => (
              <Ghost key={i} className="h-10 w-full rounded-[10px]" />
            ))}
          </div>
        ))}
      </aside>
      <main className="min-w-0 flex-1 px-4 pb-24 pt-5 md:px-[clamp(16px,3vw,36px)] md:pt-[18px]">
        <div className="mx-auto mb-5 hidden max-w-[1200px] items-center gap-3 md:flex">
          <Ghost className="mx-auto h-11 w-full max-w-[460px] rounded-xl" />
          <Ghost className="h-11 w-11 rounded-xl" />
          <Ghost className="h-11 w-11 rounded-xl" />
          <Ghost className="h-12 w-44 rounded-xl" />
        </div>
        <DashboardSkeleton />
      </main>
    </div>
  )
}
