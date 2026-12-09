"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/lib/auth-context"
import { categoryLabels } from "@/constants/categoryLabels"
import { categoryIcons, categoryPalette } from "@/components/category-icon"
import { hasMerchantIcon, matchMerchantIcon } from "@/components/transaction-icon"
import { EditRecurrenceModal } from "@/components/edit-recurrence-modal"
import { CancelRecurrenceModal } from "@/components/cancel-recurrence-modal"
import { DeleteRecurrenceModal } from "@/components/delete-recurrence-modal"
import {
  MONTHS,
  PAYMENT_LABELS,
  WEEKDAYS,
  brl,
  dm,
  freqShort,
  monthlyWeight,
  ruleOf,
  timelineDatesFor,
} from "@/lib/recurrence-view"
import {
  fetchRecurring,
  patchRecurringExpense,
  type RecurringItem,
  type RecurringPrevious,
} from "@/lib/services/expense-service"
import {
  firstOccurrence,
  nextOccurrence,
  parseISODate,
  toISODate,
  type RecurrenceRule,
} from "@/lib/recurrence"


const CIRC = 125.66
const RING = 691.15
const DAY_MS = 86_400_000

const card = "card-soft rounded-[22px] border bg-card"


function isoLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}


function br(iso: string) {
  return iso.split("-").reverse().join("/")
}

function daysUntil(todayISO: string, iso: string) {
  return Math.round((parseISODate(iso).getTime() - parseISODate(todayISO).getTime()) / DAY_MS)
}



function freqLong(r: RecurringItem) {
  const when =
    r.frequency === "weekly"
      ? `Semanal · toda ${WEEKDAYS[r.day]}`
      : r.frequency === "yearly"
        ? `Anual · todo ano em ${String(r.day).padStart(2, "0")}/${MONTHS[(r.month ?? 1) - 1]}`
        : `Mensal · todo dia ${String(r.day).padStart(2, "0")}`
  return `${when} · ${r.endAfter === null ? "sem data para terminar" : `termina após ${r.endAfter}×`}`
}


function periodDays(r: RecurringItem) {
  return r.frequency === "weekly" ? 7 : r.frequency === "yearly" ? 365 : 30
}


const PILL: Record<string, { cls: string; label: string }> = {
  ativa: { cls: "bg-[#E3F3E8] text-[#17612F] border-transparent dark:bg-[#12301F] dark:text-[#5AD69B]", label: "Ativa" },
  pausada: { cls: "bg-card text-foreground border-dashed border-foreground", label: "Pausada" },
  encerrando: { cls: "bg-[#FBE6E0] text-[#A3301A] border-transparent dark:bg-[#3A1D17] dark:text-[#FF8A73]", label: "Encerrando" },
  cancelada: { cls: "bg-[#FBE6E0] text-[#A3301A] border-transparent dark:bg-[#3A1D17] dark:text-[#FF8A73]", label: "Cancelada" },
}

function RecurrenceBadge({ r, size }: { r: RecurringItem; size: number }) {
  if (hasMerchantIcon(r.name)) {
    const icon = matchMerchantIcon(r.name)
    return (
      <span
        className="grid place-items-center overflow-hidden rounded-full border border-border/70 bg-white"
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={icon.src} alt={icon.alt} className="h-[58%] w-[58%] object-contain" />
      </span>
    )
  }
  const pal = categoryPalette[r.category as keyof typeof categoryPalette] ?? { c: "#5D6159", s: "#F2F2EC" }
  const Icon = categoryIcons[r.category as keyof typeof categoryIcons]
  return (
    <span className="grid place-items-center rounded-full" style={{ width: size, height: size, background: pal.s, color: pal.c }}>
      {Icon ? <Icon className="h-[46%] w-[46%]" strokeWidth={1.9} /> : null}
    </span>
  )
}

/** Abre o modal de exclusão de uma recorrência cancelada. */
function DeleteRuleButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-12 items-center justify-center gap-2.5 self-start whitespace-nowrap rounded-full border border-[#F0CFC6] bg-card px-4 text-sm font-medium text-[#A3301A] hover:bg-[#FBEAE5] dark:border-[#5A2A20] dark:hover:bg-[#3A1D17]"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
      </svg>
      Excluir recorrência
    </button>
  )
}

type ClockMark = { day: number; rs: RecurringItem[]; anyActive: boolean }

/** Relógio do mês: anel, ponteiro de hoje e uma marca por dia de cobrança. */
function ClockFace({
  size,
  marks,
  td,
  tm,
  daysInMonth,
  total,
  mobile = false,
}: {
  size: number
  marks: ClockMark[]
  td: number
  tm: number
  daysInMonth: number
  total: number
  mobile?: boolean
}) {
  const scale = size / 280
  const markSize = mobile ? 28 : 30

  return (
    <div className={cn("relative flex-none", !mobile && "mx-auto")} style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 280 280"
        role="img"
        aria-label={`Ciclo do mês com cobranças nos dias ${marks.map((m) => m.day).join(", ")}; hoje é dia ${td}`}
        className="absolute inset-0"
      >
        <circle cx="140" cy="140" r="126" className="fill-[#F7F7F2] dark:fill-[#1D201B]" />
        <circle cx="140" cy="140" r="122" fill="none" stroke="#C8C8BE" strokeWidth="8" strokeDasharray={`2 ${((2 * Math.PI * 122) / daysInMonth - 2).toFixed(2)}`} transform="rotate(-90 140 140)" />
        <circle className="rr-ringdraw stroke-[#E3E3DA] dark:stroke-[#2A2D28]" cx="140" cy="140" r="110" fill="none" strokeWidth="10" transform="rotate(-90 140 140)" />
        <circle
          cx="140"
          cy="140"
          r="110"
          fill="none"
          className="stroke-foreground"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${(((td - 1) / daysInMonth) * RING).toFixed(1)} ${RING}`}
          transform="rotate(-90 140 140)"
          style={{ transition: "stroke-dasharray .6s" }}
        />
        <g className="rr-orbit">
          <circle cx="140" cy="30" r="4" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" />
        </g>
        <g className="rr-hand" style={{ ["--a" as string]: `${(((td - 1) / daysInMonth) * 360).toFixed(1)}deg` }}>
          <path d="M140 140V48" className="stroke-foreground" strokeWidth="3" strokeLinecap="round" />
          <circle className="rr-glow" cx="140" cy="40" r="12" fill="#CCFF00" />
          <circle cx="140" cy="40" r="6" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
        </g>
        <circle cx="140" cy="140" r="64" className="fill-card stroke-border" />
      </svg>
      {marks.map((m, i) => {
        const a = ((m.day - 1) / daysInMonth) * 2 * Math.PI - Math.PI / 2
        const past = m.day <= td
        return (
          <span
            key={m.day}
            title={`${m.day} ${MONTHS[tm - 1]}: ${m.rs.map((r) => r.name).join(", ")}`}
            className={cn(
              "rc-pop font-mono-num absolute grid place-items-center rounded-full border-2 border-[#111311] font-bold",
              mobile ? "text-[10px]" : "text-[11px]",
              !m.anyActive ? "border-dashed bg-white text-[#111311]" : past ? "bg-[#111311] text-[#CCFF00]" : "bg-[#CCFF00] text-[#111311]",
            )}
            style={{
              width: markSize,
              height: markSize,
              marginLeft: -markSize / 2,
              marginTop: -markSize / 2,
              left: `${((140 + Math.cos(a) * 110) * scale).toFixed(1)}px`,
              top: `${((140 + Math.sin(a) * 110) * scale).toFixed(1)}px`,
              animationDelay: `${900 + i * 150}ms`,
            }}
          >
            {String(m.day).padStart(2, "0")}
          </span>
        )
      })}
      <div className="pointer-events-none absolute left-1/2 top-1/2 w-[110px] -translate-x-1/2 -translate-y-1/2 text-center">
        <div className="eyebrow !text-[9px]">{mobile ? "por mês" : `hoje · ${td} ${MONTHS[tm - 1]}`}</div>
        <div className={cn("font-mono-num mt-0.5 font-bold tracking-[-0.04em]", mobile ? "text-base" : "text-lg")}>{brl(total)}</div>
        {!mobile && <div className="text-[10px] text-muted-foreground">por mês</div>}
      </div>
    </div>
  )
}

function useIsDesktop() {
  const [desktop, setDesktop] = useState(() => (typeof window === "undefined" ? true : window.matchMedia("(min-width: 768px)").matches))
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)")
    const onChange = () => setDesktop(mq.matches)
    onChange()
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])
  return desktop
}

export function RecurrencesPage({
  onAddRecurrence,
  onBack,
}: {
  onAddRecurrence?: () => void
  onBack?: () => void
}) {
  const { user } = useAuth()
  const userId = user?.id
  const { toast } = useToast()

  const [items, setItems] = useState<RecurringItem[]>([])
  const [loading, setLoading] = useState(true)
  const [sel, setSel] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<RecurringItem | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<RecurringItem | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const isDesktop = useIsDesktop()
  /** Sanfona do mobile: undefined = padrão (primeira ativa), null = tudo fechado. */
  const [mOpen, setMOpen] = useState<string | null | undefined>(undefined)
  /** Estado de antes do último cancelamento de cada recorrência, para o "Desfazer". */
  const [snapshots, setSnapshots] = useState<Record<string, RecurringPrevious>>({})

  const today = isoLocal(new Date())
  const [ty, tm, td] = today.split("-").map(Number)
  const daysInMonth = new Date(ty, tm, 0).getDate()

  const load = useCallback(async () => {
    if (!userId) return
    try {
      const data = await fetchRecurring(userId)
      setItems(data)
      setSel((cur) => (cur && data.some((r) => r.id === cur) ? cur : (data.find((r) => r.status === "ativa") ?? data[0])?.id ?? null))
    } catch {
      toast({ title: "Erro", description: "Não foi possível carregar as recorrências.", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }, [userId, toast])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    window.addEventListener("localStorageUpdate", load)
    return () => window.removeEventListener("localStorageUpdate", load)
  }, [load])

  const live = useMemo(() => items.filter((r) => r.status === "ativa" || r.status === "encerrando"), [items])
  const paused = useMemo(() => items.filter((r) => r.status === "pausada"), [items])
  const totalMonth = useMemo(() => live.reduce((sum, r) => sum + monthlyWeight(r), 0), [live])
  const soonest = useMemo(
    () => [...live].sort((a, b) => a.nextDate.localeCompare(b.nextDate))[0],
    [live],
  )

  // Dias do mês atual com cobrança (marcas do relógio)
  const marks = useMemo(() => {
    const monthStart = parseISODate(`${ty}-${String(tm).padStart(2, "0")}-01`)
    const monthEnd = parseISODate(`${ty}-${String(tm).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`)
    const byDay = new Map<number, RecurringItem[]>()

    for (const r of items) {
      if (r.status === "cancelada") continue
      const rule = ruleOf(r)
      const since = parseISODate(r.since)
      const last = r.status === "encerrando" ? parseISODate(r.nextDate) : null
      let d = firstOccurrence(rule, monthStart)
      for (let guard = 0; d <= monthEnd && guard < 10; guard++) {
        if (d >= since && (!last || d <= last)) {
          const day = d.getUTCDate()
          byDay.set(day, [...(byDay.get(day) ?? []), r])
        }
        d = nextOccurrence(rule, d)
      }
    }

    return [...byDay.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([day, rs]) => ({ day, rs, anyActive: rs.some((r) => r.status === "ativa" || r.status === "encerrando") }))
  }, [items, ty, tm, daysInMonth])

  const cur = items.find((r) => r.id === sel) ?? null

  async function act(
    id: string,
    body: Parameters<typeof patchRecurringExpense>[2],
    after?: (previous: RecurringPrevious) => void,
  ) {
    if (!userId || busy) return
    setBusy(true)
    try {
      const res = await patchRecurringExpense(userId, id, body)
      after?.(res.previous)
      await load()
      window.dispatchEvent(new Event("localStorageUpdate"))
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error?.response?.data?.error ?? "Não foi possível concluir a ação.",
        variant: "destructive",
      })
    } finally {
      setBusy(false)
    }
  }

  const openCancel = (r: RecurringItem) => {
    setCancelTarget(r)
    setCancelOpen(true)
  }
  const openDelete = (r: RecurringItem) => {
    setDeleteTarget(r)
    setDeleteOpen(true)
  }
  const afterChange = async () => {
    await load()
    window.dispatchEvent(new Event("localStorageUpdate"))
  }

  // Ativas que sobram quando a recorrência em exclusão sair (aviso do modal)
  const remainingFor = (target: RecurringItem) => {
    const others = live.filter((r) => r.id !== target.id)
    return { count: others.length, monthly: others.reduce((sum, r) => sum + monthlyWeight(r), 0) }
  }

  const modals = (
    <>
      {userId && cancelTarget && (
        <CancelRecurrenceModal
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          userId={userId}
          item={cancelTarget}
          onChanged={afterChange}
          onCancelled={(previous) => setSnapshots((sn) => ({ ...sn, [cancelTarget.id]: previous }))}
        />
      )}
      {userId && deleteTarget && (
        <DeleteRecurrenceModal
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          userId={userId}
          item={deleteTarget}
          remaining={remainingFor(deleteTarget)}
          onChanged={afterChange}
        />
      )}
    </>
  )

  if (loading) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-5" aria-busy="true">
        <div className="h-24 w-full max-w-md animate-pulse rounded-2xl bg-muted" />
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="h-[340px] animate-pulse rounded-[22px] bg-muted" />
          <div className="h-[340px] animate-pulse rounded-[22px] bg-muted" />
        </div>
        <div className="h-72 animate-pulse rounded-[22px] bg-muted" />
      </div>
    )
  }

  const mobileHeader = (
    <header className="mc-rise flex items-center gap-3">
      <button
        type="button"
        onClick={() => onBack?.()}
        aria-label="Voltar"
        className="grid h-11 w-11 flex-none place-items-center rounded-full border border-input bg-card text-foreground hover:bg-muted"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      </button>
      <div className="min-w-0 flex-1">
        <div className="eyebrow !text-[10px]">Cobranças automáticas</div>
        <h1 className="mt-0.5 text-[26px] font-bold leading-tight tracking-[-0.04em]">Recorrências</h1>
      </div>
      <button
        type="button"
        onClick={() => onAddRecurrence?.()}
        aria-label="Nova recorrência"
        className="grid h-11 w-11 flex-none place-items-center rounded-full bg-foreground"
      >
        <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-lime text-[#111311]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
      </button>
    </header>
  )

  const header = (
    <header className="mc-rise flex flex-wrap items-end justify-between gap-[18px]">
      <div>
        <p className="m-0 text-[15px] text-foreground/80">Cobranças automáticas</p>
        <h1 className="mt-1 text-[clamp(28px,3.4vw,38px)] font-bold leading-[1.08] tracking-[-0.04em]">
          Recorrências
          <span className="bg-[linear-gradient(transparent_58%,#CCFF00_58%,#CCFF00_92%,transparent_92%)]"> no controle.</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">Pause, edite ou cancele quando quiser. Nada fica preso no banco.</p>
      </div>
      <button
        type="button"
        onClick={() => onAddRecurrence?.()}
        className="inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-[14px] border border-[#111311] bg-[#CCFF00] pl-[18px] pr-[22px] text-sm font-semibold text-[#111311] shadow-[0_3px_0_#111311] transition-[transform,box-shadow,background-color] hover:translate-y-px hover:bg-[#BFF000] hover:shadow-[0_2px_0_#111311]"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Nova recorrência
      </button>
    </header>
  )

  if (items.length === 0 || !cur) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-5">
        {isDesktop ? header : mobileHeader}
        <section className={cn(card, "mc-rise flex flex-col items-center gap-3 px-6 py-14 text-center")}>
          <h2 className="m-0 text-xl font-semibold tracking-[-0.02em]">Nenhuma recorrência ainda</h2>
          <p className="m-0 max-w-[380px] text-sm leading-normal text-muted-foreground">
            Aluguel, assinaturas, mensalidades: cadastre uma vez e o lançamento entra sozinho no extrato na data certa.
          </p>
          <button
            type="button"
            onClick={() => onAddRecurrence?.()}
            className="mt-1 inline-flex min-h-11 items-center justify-center rounded-full bg-foreground px-[18px] text-sm font-medium text-background hover:bg-foreground/85"
          >
            Criar recorrência
          </button>
        </section>
        {modals}
      </div>
    )
  }

  const rule = ruleOf(cur)
  const pal = categoryPalette[cur.category as keyof typeof categoryPalette] ?? { c: "#5D6159", s: "#F2F2EC" }
  const catName = categoryLabels[cur.category as keyof typeof categoryLabels] ?? cur.category
  const snap = snapshots[cur.id]
  const isEnding = cur.status === "encerrando"
  const isCanceled = cur.status === "cancelada" || isEnding

  const timelineDates = timelineDatesFor(cur, today)

  const yearly = cur.amount * (cur.frequency === "weekly" ? 52 : cur.frequency === "monthly" ? 12 : 1)
  const nextLeft = daysUntil(today, cur.nextDate)
  const cancelCopy = isEnding
    ? `Ainda lança a de ${dm(cur.nextDate)} e depois para.`
    : "Nenhuma cobrança futura será lançada. O histórico continua no extrato."

  // ------------------------------------------------------------------ Mobile
  const defaultOpen = (items.find((r) => r.status === "ativa") ?? items[0])?.id ?? null
  const mOpenId = mOpen === undefined ? defaultOpen : mOpen
  const mItem = items.find((r) => r.id === mOpenId) ?? null

  if (!isDesktop) {
    const kpiIcon = "grid h-[42px] w-[42px] flex-none place-items-center rounded-[13px]"

    return (
      <div className="flex w-full min-w-0 flex-col gap-3.5">
        {mobileHeader}

        <section aria-label="Relógio do mês" className={cn(card, "mc-rise flex flex-col items-center gap-3.5 px-4 py-[18px]")} style={{ animationDelay: "60ms" }}>
          <div className="flex w-full items-baseline justify-between">
            <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em]">Relógio do mês</h2>
            <span className="font-mono-num text-[11px] text-muted-foreground">
              dia {td} de {daysInMonth}
            </span>
          </div>
          <ClockFace size={250} marks={marks} td={td} tm={tm} daysInMonth={daysInMonth} total={totalMonth} mobile />
          <div className="flex w-full flex-col">
            {marks.length === 0 && <p className="m-0 py-2 text-[13px] text-muted-foreground">Nenhuma cobrança neste mês.</p>}
            {marks.map((m) => {
              const past = m.day <= td
              const activeRs = m.rs.filter((r) => r.status === "ativa" || r.status === "encerrando")
              const nextIn = Math.min(...m.rs.map((r) => daysUntil(today, r.nextDate)))
              return (
                <div key={m.day} className="flex items-center gap-3 border-t border-dashed border-border py-2.5">
                  <span
                    className={cn(
                      "font-mono-num grid h-9 min-w-9 flex-none place-items-center rounded-[11px] border-[1.5px] border-[#111311] text-[13px] font-bold",
                      !m.anyActive ? "border-dashed bg-card" : past ? "bg-muted" : "bg-[#CCFF00] text-[#111311]",
                    )}
                  >
                    {String(m.day).padStart(2, "0")}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[13px] font-semibold">{m.rs.map((r) => r.name + (r.status === "pausada" ? " (pausada)" : "")).join(", ")}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {past ? `já cobrado · volta em ${Math.max(nextIn, 0)} dias` : `cobra em ${m.day - td} dias`}
                    </span>
                  </span>
                  <span className="font-mono-num text-xs font-bold">{brl(activeRs.reduce((a, r) => a + r.amount, 0))}</span>
                </div>
              )
            })}
          </div>
        </section>

        <section aria-label="Resumo" className="grid grid-cols-2 gap-2.5">
          <article className={cn(card, "mc-rise flex items-center gap-3 p-3.5")} style={{ animationDelay: "100ms" }}>
            <span className={cn(kpiIcon, "bg-[#F1FFC2] dark:bg-[#232B0A]")}>
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
                <g className="rr-spinf">
                  <path d="M8 13a9 9 0 0 1 15.5-4.5M24 19a9 9 0 0 1-15.5 4.5" fill="none" stroke="#111311" strokeWidth="2.2" strokeLinecap="round" className="dark:stroke-[#F2F2EC]" />
                  <path d="M24 4.5l.2 4.6-4.6.2M8 27.5l-.2-4.6 4.6-.2" fill="none" stroke="#111311" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dark:stroke-[#F2F2EC]" />
                </g>
                <circle cx="16" cy="16" r="4" fill="#CCFF00" stroke="#111311" strokeWidth="1.6" />
              </svg>
            </span>
            <span>
              <span className="font-mono-num block text-[22px] font-bold leading-none">{live.length}</span>
              <span className="text-xs text-muted-foreground">ativas</span>
            </span>
          </article>
          <article className={cn(card, "mc-rise flex items-center gap-3 p-3.5")} style={{ animationDelay: "130ms" }}>
            <span className={cn(kpiIcon, "bg-muted")}>
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
                <circle cx="16" cy="16" r="12" className="fill-card stroke-foreground" strokeWidth="1.8" strokeDasharray="3 3" />
                <g className="rr-breathe">
                  <rect x="11" y="10" width="3.6" height="12" rx="1.6" className="fill-foreground" />
                  <rect x="17.4" y="10" width="3.6" height="12" rx="1.6" className="fill-foreground" />
                </g>
              </svg>
            </span>
            <span>
              <span className="font-mono-num block text-[22px] font-bold leading-none">{paused.length}</span>
              <span className="text-xs text-muted-foreground">pausadas</span>
            </span>
          </article>
          <article className={cn(card, "mc-rise flex items-center gap-3 p-3.5")} style={{ animationDelay: "160ms" }}>
            <span className={cn(kpiIcon, "bg-[#E3F3E8] dark:bg-[#12301F]")}>
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
                <ellipse cx="16" cy="26" rx="9" ry="3" fill="#1E7A3C" stroke="#111311" strokeWidth="1.5" />
                <ellipse cx="16" cy="22" rx="9" ry="3" fill="#B9F0C9" stroke="#111311" strokeWidth="1.5" />
                <ellipse cx="16" cy="18.5" rx="9" ry="3" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" />
                <g className="rr-coindrop">
                  <ellipse cx="16" cy="12" rx="9" ry="3" fill="#fff" stroke="#111311" strokeWidth="1.5" />
                </g>
              </svg>
            </span>
            <span className="min-w-0">
              <span className="font-mono-num block text-sm font-bold leading-[1.1]">{brl(totalMonth)}</span>
              <span className="text-xs text-muted-foreground">por mês</span>
            </span>
          </article>
          <article className={cn(card, "mc-rise flex items-center gap-3 p-3.5")} style={{ animationDelay: "190ms" }}>
            <span className={cn(kpiIcon, "bg-[#FBE6E0] dark:bg-[#3A1D17]")}>
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
                <g className="rr-bell">
                  <path d="M9 21c1.5-1.5 2-3.2 2-6.5a5 5 0 0 1 10 0c0 3.3.5 5 2 6.5z" fill="#fff" stroke="#111311" strokeWidth="1.8" strokeLinejoin="round" />
                  <path d="M14 24a2 2 0 0 0 4 0" fill="none" stroke="#111311" strokeWidth="1.8" strokeLinecap="round" />
                </g>
                <circle cx="23" cy="9" r="3.5" fill="#E0573A" stroke="#111311" strokeWidth="1.3" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold leading-[1.1]">{soonest ? soonest.name : "—"}</span>
              <span className="font-mono-num text-[11px] text-muted-foreground">
                {soonest ? `${dm(soonest.nextDate)} · em ${Math.max(daysUntil(today, soonest.nextDate), 0)} dias` : "nenhuma ativa"}
              </span>
            </span>
          </article>
        </section>

        <section aria-label="Suas recorrências" className={cn(card, "mc-rise flex flex-col gap-2 px-3 py-3.5")} style={{ animationDelay: "220ms" }}>
          <div className="flex items-baseline justify-between px-1 pb-1 pt-0.5">
            <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em]">Suas recorrências</h2>
            <span className="text-[11px] text-muted-foreground">toque para gerenciar</span>
          </div>
          {items.map((r) => {
            const open = r.id === mOpenId
            const left = Math.max(daysUntil(today, r.nextDate), 0)
            const frac = r.status === "ativa" ? Math.min(1, Math.max(0, (periodDays(r) - left) / periodDays(r))) : 0
            const pill = PILL[r.status]
            const rEnding = r.status === "encerrando"
            const rCanceled = r.status === "cancelada" || rEnding
            const rSnap = snapshots[r.id]
            const dates = timelineDatesFor(r, today)

            return (
              <div
                key={r.id}
                className={cn(
                  "overflow-hidden rounded-[18px] border-[1.5px]",
                  open ? "border-foreground bg-[#FAFFE6] text-[#111311] dark:bg-[#232B0A] dark:text-foreground" : "border-border/70 bg-card",
                )}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => {
                    setMOpen(open ? null : r.id)
                  }}
                  className={cn("grid w-full grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 py-2 pl-2 pr-3 text-left", r.status === "cancelada" && "opacity-75")}
                >
                  <span className="relative grid h-12 w-12 place-items-center">
                    <svg width="48" height="48" viewBox="0 0 52 52" aria-hidden="true" className="absolute inset-0">
                      <circle cx="26" cy="26" r="20" fill="none" stroke="#EDEDE6" strokeWidth="4" className="dark:stroke-[#2A2D28]" />
                      <circle
                        className="rr-arc"
                        cx="26"
                        cy="26"
                        r="20"
                        fill="none"
                        stroke={left <= 7 ? "#E0573A" : "currentColor"}
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={`${(frac * CIRC).toFixed(1)} ${CIRC}`}
                        transform="rotate(-90 26 26)"
                      />
                    </svg>
                    <span className="relative">
                      <RecurrenceBadge r={r} size={30} />
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex items-center gap-1.5">
                      <span className="relative min-w-0 text-[15px] font-semibold">
                        <span className="block truncate">{r.name}</span>
                        {r.status === "cancelada" && <span className="rr-cut absolute -left-0.5 -right-0.5 top-[52%] h-0.5 bg-[#A3301A]" />}
                      </span>
                      <span className={cn("flex-none rounded-full border px-[7px] py-0.5 text-[10px] font-semibold", pill.cls)}>{pill.label}</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {freqShort(r)} ·{" "}
                      <span className="font-medium text-foreground">
                        {r.status === "ativa" || rEnding ? `em ${left} dias` : r.status === "pausada" ? "pausada" : "encerrada"}
                      </span>
                    </span>
                  </span>
                  <span className="font-mono-num text-sm font-bold">
                    {r.type === "income" ? "+" : ""}
                    {brl(r.amount)}
                  </span>
                </button>

                {open && (
                  <div className="rr-open flex flex-col gap-3 px-3 pb-3.5 pt-1">
                    {rCanceled ? (
                      <div className="flex flex-col gap-2.5 rounded-[14px] bg-[#FBE6E0] p-3 dark:bg-[#3A1D17]">
                        <span className="text-[13px] leading-[1.45]">
                          <strong className="font-semibold">Cancelada.</strong>{" "}
                          {rEnding ? `Ainda lança a de ${dm(r.nextDate)} e para.` : "Nenhuma cobrança futura será lançada."}
                        </span>
                        {rSnap && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              act(r.id, { action: "restore", active: rSnap.active, endAfter: rSnap.endAfter, nextDate: rSnap.nextDate }, () =>
                                setSnapshots((sn) => {
                                  const { [r.id]: _drop, ...rest } = sn
                                  return rest
                                }),
                              )
                            }
                            className="inline-flex min-h-12 items-center justify-center gap-2.5 self-start whitespace-nowrap rounded-full border border-input bg-card px-4 text-sm font-medium hover:bg-muted disabled:opacity-60"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                            </svg>
                            Desfazer
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={r.status === "ativa"}
                        disabled={busy}
                        onClick={() => act(r.id, { action: r.status === "ativa" ? "pause" : "resume" })}
                        className={cn(
                          "flex min-h-14 items-center gap-2.5 rounded-[14px] border px-3 py-2.5 text-left disabled:opacity-70",
                          r.status === "ativa"
                            ? "border-[#CFE8D7] bg-[#F3FAF5] text-[#111311] dark:border-[#1E4A2D] dark:bg-[#12301F] dark:text-foreground"
                            : "border-dashed border-foreground bg-card",
                        )}
                      >
                        <span className={cn("h-[9px] w-[9px] flex-none rounded-full", r.status === "ativa" ? "rr-live bg-[#1E7A3C]" : "bg-[#C8C8BE]")} />
                        <span className="flex flex-1 flex-col gap-0.5">
                          <span className="text-[13px] font-semibold">{r.status === "ativa" ? "Ativa · cobrando" : "Pausada"}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {r.status === "ativa" ? `Próxima em ${dm(r.nextDate)}` : "Nada é lançado até retomar"}
                          </span>
                        </span>
                        <span className={cn("relative h-7 w-12 flex-none rounded-full shadow-[inset_0_0_0_1.5px_#111311] transition-colors", r.status === "ativa" ? "bg-[#CCFF00]" : "bg-[#F2F2EC]")}>
                          <span
                            className="absolute top-1 h-5 w-5 rounded-full bg-white shadow-[0_0_0_1.5px_#111311,0_2px_4px_rgba(17,19,17,0.2)] transition-[left] duration-[250ms] [transition-timing-function:cubic-bezier(.3,.7,.3,1.4)]"
                            style={{ left: r.status === "ativa" ? 24 : 4 }}
                          />
                        </span>
                      </button>
                    )}

                    {r.status === "cancelada" && <DeleteRuleButton onClick={() => openDelete(r)} />}

                    <div className="flex flex-col gap-2.5 rounded-[14px] bg-[#F7F7F2] px-2.5 pb-2.5 pt-3 dark:bg-muted">
                      <span className="eyebrow !text-[10px]">Próximas cobranças</span>
                      <div className="relative grid grid-cols-4 gap-0.5">
                        <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 2" height="2" className="absolute left-[12%] top-3 w-[76%]">
                          <path className="rc-march" d="M0 1H100" stroke={rCanceled ? "#E8B4A8" : "currentColor"} strokeWidth="2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
                        </svg>
                        {dates.map((date, i) => {
                          const crossed = r.status === "cancelada" || (rEnding && i > 0)
                          const lead = (i === 0 && r.status === "ativa") || (rEnding && i === 0)
                          return (
                            <div key={`${date}-${i}`} className={cn("relative flex flex-col items-center gap-[5px]", r.status === "pausada" && "opacity-50")}>
                              <span
                                className={cn(
                                  "rc-pop grid h-[26px] w-[26px] place-items-center rounded-full border-2",
                                  crossed ? "border-[#A3301A] bg-white" : "border-[#111311]",
                                  r.status === "pausada" && "border-dashed",
                                  !crossed && (lead ? "bg-[#CCFF00]" : "bg-white"),
                                )}
                                style={{ animationDelay: `${i * 100}ms` }}
                              >
                                {crossed && (
                                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#A3301A" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true">
                                    <path d="M6 6l12 12M18 6L6 18" />
                                  </svg>
                                )}
                              </span>
                              <span className={cn("font-mono-num text-[11px] font-semibold", crossed && "line-through")}>{dm(date)}</span>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <span>
                        <span className="eyebrow mb-[3px] block !text-[9px]">Pagamento</span>
                        {r.paymentType ? (PAYMENT_LABELS[r.paymentType] ?? r.paymentType) : "Entrada"}
                      </span>
                      <span>
                        <span className="eyebrow mb-[3px] block !text-[9px]">{r.type === "income" ? "Já recebido" : "Já pago"}</span>
                        <span className="font-mono-num">
                          {r.generatedCount}× · {brl(r.amount * r.generatedCount)}
                        </span>
                      </span>
                    </div>

                    {!rCanceled && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openCancel(r)}
                          className="inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full border border-[#F0CFC6] bg-card px-4 text-sm font-medium text-[#A3301A] hover:bg-[#FBEAE5] dark:border-[#5A2A20] dark:hover:bg-[#3A1D17]"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M5.6 5.6l12.8 12.8" />
                          </svg>
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(true)}
                          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-foreground py-0 pl-2 pr-5 text-sm font-medium text-background hover:bg-foreground/85"
                        >
                          <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full bg-lime text-[#111311]">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
                            </svg>
                          </span>
                          Editar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </section>

        {modals}

        {userId && mItem && (
          <EditRecurrenceModal
            open={editing}
            onOpenChange={setEditing}
            userId={userId}
            item={mItem}
            onSaved={async () => {
              await load()
              window.dispatchEvent(new Event("localStorageUpdate"))
            }}
          />
        )}
      </div>
    )
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      {header}

      <div className="flex flex-wrap items-stretch gap-4">
        {/* Relógio do mês */}
        <section
          aria-label="Ciclo do mês"
          className={cn(card, "mc-rise flex min-w-0 flex-[1.4_1_520px] flex-wrap items-center gap-[22px] p-[22px]")}
          style={{ animationDelay: "60ms" }}
        >
          <ClockFace size={280} marks={marks} td={td} tm={tm} daysInMonth={daysInMonth} total={totalMonth} />

          <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-3">
            <div>
              <h2 className="m-0 text-lg font-semibold tracking-[-0.02em]">Relógio do mês</h2>
              <p className="mt-1 text-[13px] leading-[1.45] text-muted-foreground">
                Cada marca é um dia de cobrança. O ponteiro mostra onde você está no ciclo.
              </p>
            </div>
            {marks.length === 0 && <p className="m-0 text-[13px] text-muted-foreground">Nenhuma cobrança neste mês.</p>}
            {marks.map((m) => {
              const past = m.day <= td
              const activeRs = m.rs.filter((r) => r.status === "ativa" || r.status === "encerrando")
              const nextIn = Math.min(...m.rs.map((r) => daysUntil(today, r.nextDate)))
              return (
                <div key={m.day} className="flex items-start gap-3 border-t border-dashed border-border py-2.5">
                  <span
                    className={cn(
                      "font-mono-num grid h-10 min-w-10 flex-none place-items-center rounded-xl border-[1.5px] border-[#111311] text-sm font-bold",
                      !m.anyActive ? "border-dashed bg-card" : past ? "bg-muted" : "bg-[#CCFF00] text-[#111311]",
                    )}
                  >
                    {String(m.day).padStart(2, "0")}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    <span className="text-sm font-semibold">
                      {m.rs.map((r) => r.name + (r.status === "pausada" ? " (pausada)" : "")).join(", ")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {past ? `já cobrado em ${MONTHS[tm - 1]} · próxima em ${Math.max(nextIn, 0)} dias` : `cobra em ${m.day - td} dias`}
                    </span>
                  </span>
                  <span className="font-mono-num whitespace-nowrap text-[13px] font-bold">
                    {brl(activeRs.reduce((a, r) => a + r.amount, 0))}
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        {/* KPIs */}
        <div className="grid min-w-0 flex-[1_1_340px] grid-cols-2 gap-3">
          <article className={cn(card, "rr-kpi mc-rise flex flex-col gap-2.5 p-4")} style={{ animationDelay: "100ms" }}>
            <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#F1FFC2] dark:bg-[#232B0A]">
              <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
                <g className="rr-spinf">
                  <path d="M8 13a9 9 0 0 1 15.5-4.5" fill="none" stroke="#111311" strokeWidth="2.2" strokeLinecap="round" className="dark:stroke-[#F2F2EC]" />
                  <path d="M24 4.5l.2 4.6-4.6.2" fill="none" stroke="#111311" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dark:stroke-[#F2F2EC]" />
                  <path d="M24 19a9 9 0 0 1-15.5 4.5" fill="none" stroke="#111311" strokeWidth="2.2" strokeLinecap="round" className="dark:stroke-[#F2F2EC]" />
                  <path d="M8 27.5l-.2-4.6 4.6-.2" fill="none" stroke="#111311" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="dark:stroke-[#F2F2EC]" />
                </g>
                <circle cx="16" cy="16" r="4" fill="#CCFF00" stroke="#111311" strokeWidth="1.6" />
              </svg>
            </span>
            <span className="text-[13px] font-medium text-foreground/80">Ativas</span>
            <span className="font-mono-num text-[30px] font-bold leading-none tracking-[-0.05em]">{live.length}</span>
          </article>

          <article className={cn(card, "rr-kpi mc-rise flex flex-col gap-2.5 p-4")} style={{ animationDelay: "140ms" }}>
            <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-muted">
              <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
                <circle cx="16" cy="16" r="12" className="fill-card stroke-foreground" strokeWidth="1.8" strokeDasharray="3 3" />
                <g className="rr-breathe">
                  <rect x="11" y="10" width="3.6" height="12" rx="1.6" className="fill-foreground" />
                  <rect x="17.4" y="10" width="3.6" height="12" rx="1.6" className="fill-foreground" />
                </g>
              </svg>
            </span>
            <span className="text-[13px] font-medium text-foreground/80">Pausadas</span>
            <span className="font-mono-num text-[30px] font-bold leading-none tracking-[-0.05em]">{paused.length}</span>
          </article>

          <article className={cn(card, "rr-kpi mc-rise flex flex-col gap-2.5 p-4")} style={{ animationDelay: "180ms" }}>
            <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#E3F3E8] dark:bg-[#12301F]">
              <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
                <ellipse cx="16" cy="26" rx="9" ry="3" fill="#1E7A3C" stroke="#111311" strokeWidth="1.5" />
                <path d="M7 22v4M25 22v4" stroke="#111311" strokeWidth="1.5" />
                <ellipse cx="16" cy="22" rx="9" ry="3" fill="#B9F0C9" stroke="#111311" strokeWidth="1.5" />
                <ellipse cx="16" cy="18.5" rx="9" ry="3" fill="#CCFF00" stroke="#111311" strokeWidth="1.5" />
                <g className="rr-coindrop">
                  <ellipse cx="16" cy="12" rx="9" ry="3" fill="#fff" stroke="#111311" strokeWidth="1.5" />
                </g>
              </svg>
            </span>
            <span className="text-[13px] font-medium text-foreground/80">Compromisso / mês</span>
            <span className="font-mono-num text-[22px] font-bold leading-none tracking-[-0.04em]">{brl(totalMonth)}</span>
          </article>

          <article className={cn(card, "rr-kpi mc-rise flex flex-col gap-2.5 p-4")} style={{ animationDelay: "220ms" }}>
            <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#FBE6E0] dark:bg-[#3A1D17]">
              <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
                <g className="rr-bell">
                  <path d="M9 21c1.5-1.5 2-3.2 2-6.5a5 5 0 0 1 10 0c0 3.3.5 5 2 6.5z" fill="#fff" stroke="#111311" strokeWidth="1.8" strokeLinejoin="round" />
                  <path d="M14 24a2 2 0 0 0 4 0" fill="none" stroke="#111311" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M16 7v2" stroke="#111311" strokeWidth="1.8" strokeLinecap="round" />
                </g>
                <circle cx="23" cy="9" r="3.5" fill="#E0573A" stroke="#111311" strokeWidth="1.3" />
              </svg>
            </span>
            <span className="text-[13px] font-medium text-foreground/80">Próxima cobrança</span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-lg font-bold leading-[1.1] tracking-[-0.02em]">{soonest ? soonest.name : "—"}</span>
              <span className="font-mono-num text-xs text-muted-foreground">
                {soonest ? `${dm(soonest.nextDate)} · em ${Math.max(daysUntil(today, soonest.nextDate), 0)} dias` : "nenhuma ativa"}
              </span>
            </span>
          </article>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        {/* Lista */}
        <section
          aria-label="Lista de recorrências"
          className={cn(card, "mc-rise flex min-w-0 flex-[1.4_1_480px] flex-col gap-2 p-[18px]")}
          style={{ animationDelay: "260ms" }}
        >
          <div className="flex items-center justify-between px-1 pb-2 pt-0.5">
            <h2 className="m-0 text-[17px] font-semibold tracking-[-0.02em]">Suas recorrências</h2>
            <span className="font-mono-num text-xs text-muted-foreground">{items.length} no total</span>
          </div>
          {items.map((r) => {
            const on = r.id === cur.id
            const left = Math.max(daysUntil(today, r.nextDate), 0)
            const frac = r.status === "ativa" ? Math.min(1, Math.max(0, (periodDays(r) - left) / periodDays(r))) : 0
            const pill = PILL[r.status]
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSel(r.id)
                }}
                aria-pressed={on}
                className={cn(
                  "rr-row grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3.5 rounded-[18px] border-[1.5px] py-2.5 pl-2.5 pr-3.5 text-left sm:grid-cols-[52px_minmax(0,1fr)_auto_auto]",
                  on ? "border-foreground bg-[#F1FFC2] text-[#111311] dark:bg-[#232B0A] dark:text-foreground" : "border-border/70 bg-card",
                  r.status === "cancelada" && "opacity-70",
                )}
              >
                <span className="relative grid h-[52px] w-[52px] place-items-center">
                  <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true" className="absolute inset-0">
                    <circle cx="26" cy="26" r="20" fill="none" stroke="#EDEDE6" strokeWidth="4" className="dark:stroke-[#2A2D28]" />
                    <circle
                      className="rr-arc"
                      cx="26"
                      cy="26"
                      r="20"
                      fill="none"
                      stroke={left <= 7 ? "#E0573A" : "currentColor"}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={`${(frac * CIRC).toFixed(1)} ${CIRC}`}
                      transform="rotate(-90 26 26)"
                    />
                  </svg>
                  <span className="relative">
                    <RecurrenceBadge r={r} size={34} />
                  </span>
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="relative self-start text-[15px] font-semibold">
                    <span className="truncate">{r.name}</span>
                    {r.status === "cancelada" && (
                      <span className="rr-cut absolute -left-0.5 -right-0.5 top-[52%] h-0.5 bg-[#A3301A]" />
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {freqShort(r)} ·{" "}
                    <span className="font-medium text-foreground">
                      {r.status === "ativa" || r.status === "encerrando"
                        ? `em ${left} dias`
                        : r.status === "pausada"
                          ? "pausada"
                          : "encerrada"}
                    </span>
                  </span>
                </span>
                <span className={cn("hidden rounded-full border px-2.5 py-1 text-xs font-semibold sm:inline-block", pill.cls)}>{pill.label}</span>
                <span className="font-mono-num min-w-[88px] text-right text-[15px] font-bold">
                  {r.type === "income" ? "+" : ""}
                  {brl(r.amount)}
                </span>
              </button>
            )
          })}
        </section>

        {/* Detalhes */}
        <section
          aria-label="Detalhes da recorrência"
          className={cn(card, "mc-rise flex min-w-0 flex-[1_1_360px] flex-col gap-4 p-[22px]")}
          style={{ animationDelay: "300ms" }}
        >
          <div className="flex items-center gap-3.5">
            <span className="relative grid h-[60px] w-[60px] flex-none place-items-center">
              <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true" className="absolute inset-0">
                <circle className="rr-spin" cx="30" cy="30" r="27" fill="none" stroke={pal.c} strokeWidth="1.5" strokeDasharray="3 5" opacity=".6" />
              </svg>
              <RecurrenceBadge r={cur} size={48} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="m-0 truncate text-xl font-semibold tracking-[-0.03em]">{cur.name}</h2>
              <p className="mt-[3px] text-[13px] text-muted-foreground">{freqLong(cur)}</p>
            </div>
            <span className="font-mono-num text-[22px] font-bold tracking-[-0.04em]">{brl(cur.amount)}</span>
          </div>

          {isCanceled ? (
            <div className="sc-rise flex items-center gap-3 rounded-[14px] bg-[#FBE6E0] p-3.5 dark:bg-[#3A1D17]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A3301A" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="flex-none">
                <circle cx="12" cy="12" r="9" />
                <path d="M5.6 5.6l12.8 12.8" />
              </svg>
              <span className="flex-1 text-[13px] leading-[1.45]">
                <strong className="font-semibold">Recorrência cancelada.</strong> {cancelCopy}
              </span>
              {snap && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    act(cur.id, { action: "restore", active: snap.active, endAfter: snap.endAfter, nextDate: snap.nextDate }, () =>
                      setSnapshots((s) => {
                        const { [cur.id]: _drop, ...rest } = s
                        return rest
                      }),
                    )
                  }
                  className="inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full border border-input bg-card px-4 text-[15px] font-medium text-foreground hover:bg-muted disabled:opacity-60"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                  </svg>
                  Desfazer
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              role="switch"
              aria-checked={cur.status === "ativa"}
              disabled={busy}
              onClick={() => act(cur.id, { action: cur.status === "ativa" ? "pause" : "resume" })}
              className={cn(
                "flex min-h-[60px] items-center gap-3 rounded-[14px] border px-3.5 py-3 text-left transition-colors disabled:opacity-70",
                cur.status === "ativa"
                  ? "border-[#CFE8D7] bg-[#F3FAF5] text-[#111311] dark:border-[#1E4A2D] dark:bg-[#12301F] dark:text-foreground"
                  : "border-dashed border-foreground bg-card",
              )}
            >
              <span className={cn("h-2.5 w-2.5 flex-none rounded-full", cur.status === "ativa" ? "rr-live bg-[#1E7A3C]" : "bg-[#C8C8BE]")} />
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold">{cur.status === "ativa" ? "Ativa · cobrando" : "Pausada"}</span>
                <span className="text-xs text-muted-foreground">
                  {cur.status === "ativa"
                    ? `Próxima em ${dm(cur.nextDate)} · ${brl(cur.amount)}`
                    : "Nenhuma cobrança é lançada até você retomar"}
                </span>
              </span>
              <span
                className={cn("relative h-[30px] w-[52px] flex-none rounded-full shadow-[inset_0_0_0_1.5px_#111311] transition-colors", cur.status === "ativa" ? "bg-[#CCFF00]" : "bg-[#F2F2EC]")}
              >
                <span
                  className="absolute top-1 h-[22px] w-[22px] rounded-full bg-white shadow-[0_0_0_1.5px_#111311,0_2px_4px_rgba(17,19,17,0.2)] transition-[left] duration-[250ms] [transition-timing-function:cubic-bezier(.3,.7,.3,1.4)]"
                  style={{ left: cur.status === "ativa" ? 26 : 4 }}
                />
              </span>
            </button>
          )}

          {cur.status === "cancelada" && <DeleteRuleButton onClick={() => openDelete(cur)} />}

          {/* Próximas cobranças */}
          <div className="flex flex-col gap-3 rounded-2xl bg-[#F7F7F2] px-4 pb-3 pt-3.5 dark:bg-muted">
            <div className="flex items-baseline justify-between">
              <span className="eyebrow">Próximas cobranças</span>
              <span className="font-mono-num text-xs text-muted-foreground">
                {cur.status === "ativa" ? `${brl(yearly)} por ano` : cur.status === "pausada" ? "pausada" : "encerrada"}
              </span>
            </div>
            <div className="relative grid grid-cols-4 gap-1">
              <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 2" height="2" className="absolute left-[12%] top-[13px] w-[76%]">
                <path className="rc-march" d="M0 1H100" stroke={isCanceled ? "#E8B4A8" : "currentColor"} strokeWidth="2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
              </svg>
              {timelineDates.map((date, i) => {
                const crossed = cur.status === "cancelada" || (isEnding && i > 0)
                const first = i === 0 && cur.status === "ativa"
                const keep = isEnding && i === 0
                return (
                  <div key={`${date}-${i}`} className={cn("relative flex flex-col items-center gap-1.5", cur.status === "pausada" && "opacity-50")}>
                    <span
                      className={cn(
                        "rc-pop grid h-7 w-7 place-items-center rounded-full border-2",
                        crossed ? "border-[#A3301A] bg-white" : "border-[#111311]",
                        cur.status === "pausada" && "border-dashed",
                        !crossed && (first || keep) ? "bg-[#CCFF00]" : !crossed ? "bg-white" : "",
                      )}
                      style={{ animationDelay: `${i * 110}ms` }}
                    >
                      {crossed && (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#A3301A" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true">
                          <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                      )}
                    </span>
                    <span className={cn("font-mono-num text-xs font-semibold", crossed && "line-through")}>{dm(date)}</span>
                  </div>
                )
              })}
            </div>
          </div>

          <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            <div>
              <dt className="eyebrow mb-1 !text-[10px]">Categoria</dt>
              <dd className="m-0 flex items-center gap-1.5 font-medium">
                <span className="h-2 w-2 rounded-full" style={{ background: pal.c }} />
                {catName}
              </dd>
            </div>
            <div>
              <dt className="eyebrow mb-1 !text-[10px]">Pagamento</dt>
              <dd className="m-0 font-medium">{cur.paymentType ? (PAYMENT_LABELS[cur.paymentType] ?? cur.paymentType) : "Entrada"}</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1 !text-[10px]">Começou em</dt>
              <dd className="font-mono-num m-0 font-medium">{br(cur.since)}</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1 !text-[10px]">{cur.type === "income" ? "Já recebido" : "Já pago"}</dt>
              <dd className="font-mono-num m-0 font-medium">
                {cur.generatedCount}× · {brl(cur.amount * cur.generatedCount)}
              </dd>
            </div>
          </dl>

          {!isCanceled && (
            <div className="mt-auto flex gap-2 border-t border-dashed border-border pt-3.5">
              <button
                type="button"
                onClick={() => openCancel(cur)}
                className="inline-flex min-h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full border border-[#F0CFC6] bg-card px-4 text-[15px] font-medium text-[#A3301A] hover:bg-[#FBEAE5] dark:border-[#5A2A20] dark:hover:bg-[#3A1D17]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M5.6 5.6l12.8 12.8" />
                </svg>
                Cancelar recorrência
              </button>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-foreground py-0 pl-2 pr-[22px] text-[15px] font-medium text-background transition-colors hover:bg-foreground/85"
              >
                <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-lime text-[#111311]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
                  </svg>
                </span>
                Editar
              </button>
            </div>
          )}
        </section>
      </div>

      {modals}

      {userId && (
        <EditRecurrenceModal
          open={editing}
          onOpenChange={setEditing}
          userId={userId}
          item={cur}
          onSaved={async () => {
            await load()
            window.dispatchEvent(new Event("localStorageUpdate"))
          }}
        />
      )}
    </div>
  )
}
