"use client"

import { cn } from "@/lib/utils"
import { upcomingDates, type Frequency } from "@/lib/recurrence"

export type RepeatMode = "single" | "installments" | "recurring"
export type RecurrenceEnd = "never" | "12x"

export interface RecurrenceState {
  mode: RepeatMode
  installments: number
  frequency: Frequency
  /** Dia do mês (1-28) ou dia da semana (0-6) conforme a frequência. */
  day: number
  end: RecurrenceEnd
}

export const RECURRENCE_END_COUNT = 12

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

function brl(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

function dayMonth(iso: string, withYear = false) {
  const [y, m, d] = iso.split("-").map(Number)
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]}${withYear ? ` ${String(y).slice(2)}` : ""}`
}

/** Dia/mês padrão da recorrência a partir da data do passo 1. */
export function defaultRecurrenceDay(frequency: Frequency, dateISO: string) {
  const [y, m, d] = dateISO.split("-").map(Number)
  if (frequency === "weekly") return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return Math.min(28, d)
}

export function recurrenceMonth(dateISO: string) {
  return Number(dateISO.split("-")[1])
}

const modeBase =
  "flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] px-0.5 py-1.5 text-xs font-semibold transition-colors hover:border-foreground sm:min-h-24 sm:gap-2 sm:rounded-2xl sm:px-1 sm:py-2.5 sm:text-[13px]"

const stepBtn =
  "grid h-10 w-10 flex-none place-items-center rounded-xl border border-input bg-card text-foreground transition-colors hover:bg-muted"

function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ id: T; label: string }>
  value: T
  onChange: (id: T) => void
  className?: string
}) {
  return (
    <div className={cn("grid gap-1 rounded-[14px] bg-muted p-1", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "min-h-10 rounded-xl px-1.5 text-[13px] font-medium transition-colors",
              on ? "bg-card text-foreground shadow-[0_1px_3px_rgba(17,19,17,0.15)]" : "text-muted-foreground",
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function RecurrenceStep({
  state,
  onChange,
  amount,
  dateISO,
  canInstall,
  hideModes = false,
  yearlyMonth,
}: {
  state: RecurrenceState
  onChange: (next: RecurrenceState) => void
  amount: number
  dateISO: string
  /** Parcelamento só existe para despesas no crédito. */
  canInstall: boolean
  /** Edição de uma recorrência existente: some o seletor Única/Parcelada/Recorrente. */
  hideModes?: boolean
  /** Mês fixo da recorrência anual (na edição, a data base é hoje e não o mês da regra). */
  yearlyMonth?: number
}) {
  const set = (patch: Partial<RecurrenceState>) => onChange({ ...state, ...patch })
  const { mode, frequency, day, end, installments } = state

  const monthNumber = yearlyMonth ?? recurrenceMonth(dateISO)

  // Prévia das próximas cobranças / parcelas
  let timeline: Array<{ date: string; tag: string }> = []
  if (mode === "recurring") {
    const dates = upcomingDates(
      { frequency, day, month: monthNumber },
      dateISO,
      4,
      end === "12x" ? RECURRENCE_END_COUNT : null,
    )
    timeline = dates.map((d, i) => ({ date: dayMonth(d, frequency === "yearly"), tag: i === 0 ? "1º" : "" }))
  } else if (mode === "installments") {
    const [y, m, d] = dateISO.split("-").map(Number)
    timeline = Array.from({ length: Math.min(4, installments) }, (_, i) => {
      const x = new Date(Date.UTC(y, m - 1 + i, d))
      return { date: dayMonth(x.toISOString().slice(0, 10)), tag: `${i + 1}/${installments}` }
    })
  }

  const perInstallment = amount / Math.max(1, installments)
  const monthlyEstimate = frequency === "weekly" ? amount * 4.33 : frequency === "yearly" ? amount / 12 : amount

  const timelineNote =
    mode === "installments"
      ? installments > 4
        ? `mais ${installments - 4} depois`
        : `quita em ${installments}×`
      : end === "never"
        ? `≈ ${brl(monthlyEstimate)}/mês`
        : `até completar ${RECURRENCE_END_COUNT}×`

  const dayLabel = frequency === "weekly" ? "Toda" : frequency === "yearly" ? "Todo ano em" : "Todo dia"
  const dayText =
    frequency === "weekly"
      ? WEEKDAYS[day]
      : frequency === "yearly"
        ? `${String(day).padStart(2, "0")}/${MONTHS[monthNumber - 1]}`
        : String(day).padStart(2, "0")

  const stepDay = (dir: 1 | -1) => {
    if (frequency === "weekly") set({ day: (day + dir + 7) % 7 })
    else set({ day: dir === 1 ? (day >= 28 ? 1 : day + 1) : day <= 1 ? 28 : day - 1 })
  }

  const modes: Array<{ id: RepeatMode; label: string; hint: string; disabled?: boolean }> = [
    { id: "single", label: "Única", hint: "só uma vez" },
    { id: "installments", label: "Parcelada", hint: canInstall ? "nº de vezes" : "só no crédito", disabled: !canInstall },
    { id: "recurring", label: "Recorrente", hint: "todo mês, semana…" },
  ]

  return (
    <>
      <div role="radiogroup" aria-label="Tipo de repetição" className={cn("grid grid-cols-3 gap-1.5 sm:gap-2", hideModes && "hidden")}>
        {modes.map((m) => {
          const on = m.id === mode
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={m.disabled}
              onClick={() => set({ mode: m.id })}
              className={cn(
                modeBase,
                on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground",
                m.disabled && "cursor-not-allowed opacity-45 hover:border-border",
              )}
            >
              <ModeIcon mode={m.id} on={on} />
              {m.label}
              <span className="hidden text-[11px] font-normal opacity-75 sm:block">{m.hint}</span>
            </button>
          )
        })}
      </div>

      {mode === "single" && (
        <div className="sc-rise flex items-center gap-3 rounded-2xl bg-[#F7F7F2] p-3.5 text-[13px] leading-[1.45] dark:bg-muted sm:p-4 sm:text-sm">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="hidden flex-none sm:block">
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
          <span>
            Lançado uma única vez em <span className="font-mono-num font-semibold">{dateISO.split("-").reverse().join("/")}</span>.
            <span className="hidden sm:inline"> Nada se repete.</span>
          </span>
        </div>
      )}

      {mode === "installments" && (
        <div className="sc-rise flex items-center justify-between gap-3 rounded-2xl border border-border px-3.5 py-3 sm:px-4 sm:py-3.5">
          <span className="flex flex-col gap-0.5">
            <span className="text-[13px] font-semibold">
              <span className="sm:hidden">Parcelas</span>
              <span className="hidden sm:inline">Número de parcelas</span>
            </span>
            <span className="text-[11px] text-muted-foreground sm:text-xs">
              Total <span className="font-mono-num text-foreground">{brl(amount)}</span> ·{" "}
              <span className="font-mono-num text-foreground">{brl(perInstallment)}</span>/parcela
            </span>
          </span>
          <span className="flex items-center gap-1.5 sm:gap-2">
            <button type="button" className={stepBtn} aria-label="Menos parcelas" onClick={() => set({ installments: Math.max(2, installments - 1) })}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </button>
            <span className="font-mono-num min-w-10 text-center text-xl font-bold sm:min-w-11 sm:text-[22px]">{installments}×</span>
            <button type="button" className={stepBtn} aria-label="Mais parcelas" onClick={() => set({ installments: Math.min(48, installments + 1) })}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </span>
        </div>
      )}

      {mode === "recurring" && (
        <div className="sc-rise flex flex-col gap-3 sm:gap-3.5">
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Frequência</span>
            <Segmented
              options={[
                { id: "weekly", label: "Semanal" },
                { id: "monthly", label: "Mensal" },
                { id: "yearly", label: "Anual" },
              ]}
              value={frequency}
              onChange={(f) => set({ frequency: f, day: defaultRecurrenceDay(f, dateISO) })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold sm:text-[13px]">{dayLabel}</span>
              <span className="flex items-center justify-between gap-1.5 rounded-[14px] border border-border p-1 sm:p-[5px]">
                <button type="button" className={stepBtn} aria-label="Anterior" onClick={() => stepDay(-1)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="M15 6l-6 6 6 6" />
                  </svg>
                </button>
                <span className="font-mono-num text-sm font-bold sm:text-base">{dayText}</span>
                <button type="button" className={stepBtn} aria-label="Próximo" onClick={() => stepDay(1)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold sm:text-[13px]">Termina</span>
              <Segmented
                options={[
                  { id: "never", label: "Nunca" },
                  { id: "12x", label: `Após ${RECURRENCE_END_COUNT}×` },
                ]}
                value={end}
                onChange={(e) => set({ end: e })}
              />
            </div>
          </div>
        </div>
      )}

      {mode !== "single" && (
        <div className="flex flex-col gap-3 rounded-2xl bg-[#F7F7F2] px-3 pb-2.5 pt-3 dark:bg-muted sm:px-4 sm:pb-3 sm:pt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="eyebrow !text-[10px] sm:!text-[11px]">{mode === "installments" ? "Parcelas" : "Próximas cobranças"}</span>
            <span className="font-mono-num text-[11px] text-muted-foreground sm:text-xs">{timelineNote}</span>
          </div>
          <div className="relative grid grid-cols-4 gap-1">
            <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 2" height="2" className="absolute left-[12%] top-[13px] w-[76%]">
              <path className="rc-march" d="M0 1H100" stroke="currentColor" strokeWidth="2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
            </svg>
            {timeline.map((t, i) => (
              <div key={`${t.date}-${i}`} className="relative flex flex-col items-center gap-1.5">
                <span
                  className={cn(
                    "rc-pop font-mono-num grid h-7 min-w-7 place-items-center rounded-full border-2 border-[#111311] px-1 text-[9px] font-bold text-[#111311] sm:text-[10px]",
                    i === 0 ? "bg-lime" : "bg-white",
                  )}
                  style={{ animationDelay: `${i * 120}ms` }}
                >
                  {t.tag}
                </span>
                <span className="font-mono-num text-[11px] font-semibold sm:text-xs">{t.date}</span>
                <span className="font-mono-num text-[10px] text-muted-foreground sm:text-[11px]">
                  {brl(mode === "installments" ? perInstallment : amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function ModeIcon({ mode, on }: { mode: RepeatMode; on: boolean }) {
  const fill = on ? "#CCFF00" : "#F2F2EC"
  const ink = "#111311"

  if (mode === "single") {
    return (
      <svg width="40" height="32" viewBox="0 0 40 32" aria-hidden="true">
        <path d="M12 3h16v24l-2.7-1.8-2.6 1.8-2.7-1.8-2.7 1.8-2.6-1.8L12 27z" fill={fill} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M16 9h8M16 13h8M16 17h5" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )
  }

  if (mode === "installments") {
    return (
      <svg width="40" height="32" viewBox="0 0 40 32" aria-hidden="true">
        <rect x="9" y="4" width="22" height="14" rx="3" fill="none" stroke={on ? "#fff" : ink} strokeWidth="1.4" opacity=".5" />
        <g className="rc-stack">
          <rect x="6" y="9" width="24" height="16" rx="3" fill={fill} stroke={ink} strokeWidth="1.6" />
          <text x="18" y="21" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="8" fontWeight="700" fill={ink}>
            1/10
          </text>
        </g>
      </svg>
    )
  }

  return (
    <svg width="40" height="32" viewBox="0 0 40 32" aria-hidden="true">
      <rect x="9" y="6" width="22" height="21" rx="4" fill={fill} stroke={ink} strokeWidth="1.6" />
      <path d="M9 12h22M14 3.5v5M26 3.5v5" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
      <g className="rc-spin">
        <path d="M16 19.5a4 4 0 0 1 7-2.6M24 19.5a4 4 0 0 1-7 2.6" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M23.3 14.8l.2 2.4-2.4.2M16.7 24.2l-.2-2.4 2.4-.2" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

/** Texto curto da regra, para o modal de sucesso. */
export function recurrenceSummary(state: RecurrenceState, dateISO: string) {
  const month = MONTHS[recurrenceMonth(dateISO) - 1]
  const when =
    state.frequency === "weekly"
      ? `Toda ${WEEKDAYS[state.day]}`
      : state.frequency === "yearly"
        ? `Todo ano em ${String(state.day).padStart(2, "0")}/${month}`
        : `Todo mês, dia ${String(state.day).padStart(2, "0")}`
  return `${when} · ${state.end === "12x" ? `${RECURRENCE_END_COUNT} vezes` : "sem data final"}`
}
