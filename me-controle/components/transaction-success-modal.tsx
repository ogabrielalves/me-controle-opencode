"use client"

import { useEffect, useMemo } from "react"
import { cn } from "@/lib/utils"
import { categoryColor } from "@/components/category-icon"
import { PaymentCardArt } from "@/components/payment-card-art"
import { McModal, McModalClose, McModalTitle, McPrimaryButton, McSecondaryButton, arrowIcon, plusIcon } from "@/components/ui/mc-modal"

export interface TransactionSuccessData {
  type: "expense" | "income"
  name: string
  amount: number
  category: string
  categoryLabel: string
  paymentType: string | null
  paymentLabel: string
  /** yyyy-mm-dd */
  date: string
  installments: number
  /** Resumo da regra, quando o lançamento é recorrente. */
  recurrence?: string
  /** Saldo do mês antes e depois do lançamento (omitidos se não foi possível calcular). */
  balanceBefore?: number
  balanceAfter?: number
}

interface TransactionSuccessModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  data: TransactionSuccessData | null
  onAddAnother: () => void
  onViewStatement: () => void
}

const AUTO_CLOSE_MS = 7000
const CONFETTI_COLORS = ["#CCFF00", "#111311", "#fff", "#DDF56A", "#1E7A3C"]

function brl(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

function signed(value: number) {
  return `${value < 0 ? "−" : ""}${brl(Math.abs(value))}`
}

function formatDateBR(iso: string) {
  const [y, m, d] = iso.split("-")
  return y && m && d ? `${d}/${m}/${y}` : iso
}

function monthName(iso: string) {
  const [y, m] = iso.split("-").map(Number)
  if (!y || !m) return "este mês"
  return new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long" })
}

export function TransactionSuccessModal({
  open,
  onOpenChange,
  data,
  onAddAnother,
  onViewStatement,
}: TransactionSuccessModalProps) {
  // Fecha sozinho (a barra no rodapé mostra o tempo restante)
  useEffect(() => {
    if (!open) return
    const id = setTimeout(() => onOpenChange(false), AUTO_CLOSE_MS)
    return () => clearTimeout(id)
  }, [open, onOpenChange])

  const confetti = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = ((-160 + (i * 140) / 21) * Math.PI) / 180
        const d = 120 + ((i * 37) % 70)
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length]
        return {
          color,
          border: color === "#fff" ? "1px solid #111311" : "0",
          x: `${Math.round(Math.cos(a) * d * 1.4)}px`,
          y: `${Math.round(Math.sin(a) * d)}px`,
          r: `${((i * 97) % 540) - 270}deg`,
          delay: `${300 + (i % 5) * 60}ms`,
        }
      }),
    [],
  )

  if (!data) return null

  const isOut = data.type === "expense"
  const hasBalance = data.balanceBefore !== undefined && data.balanceAfter !== undefined
  const amountText = `${isOut ? "−" : "+"}${brl(data.amount)}`
  const title = data.recurrence ? "Recorrência criada" : isOut ? "Despesa registrada" : "Entrada registrada"

  return (
    <McModal open={open} onOpenChange={onOpenChange} className="sm:w-[460px]">
      {/* Cena animada */}
      <div className={cn("relative h-[220px] flex-none overflow-hidden", isOut ? "bg-[#F2F2EC] dark:bg-[#1D201B]" : "bg-[#F1FFC2] dark:bg-[#232B0A]")}>
        <McModalClose className="absolute right-3.5 top-3.5 z-[2] m-0 bg-white/75 text-[#111311] hover:bg-white" />

        {isOut ? (
          <svg width="100%" height="220" viewBox="0 0 460 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0">
            <defs>
              <clipPath id="sc-paper">
                <rect x="150" y="70" width="160" height="150" />
              </clipPath>
            </defs>
            <ellipse cx="230" cy="210" rx="96" ry="7" fill="#E3E3DA" />
            <g clipPath="url(#sc-paper)">
              <g className="sc-printout">
                <path d="M176 70h108v120l-9 6-9-6-9 6-9-6-9 6-9-6-9 6-9-6-9 6-9-6-9 6-9-6z" fill="#fff" stroke="#111311" strokeWidth="2" strokeLinejoin="round" />
                <path d="M192 92h76M192 106h76M192 120h46" stroke="#D2D2C8" strokeWidth="5" strokeLinecap="round" />
                <path d="M190 140h80" stroke="#111311" strokeWidth="1.5" strokeDasharray="4 4" />
                <text x="230" y="168" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="19" fontWeight="700" fill="#A3301A">
                  {amountText}
                </text>
              </g>
            </g>
            <rect x="146" y="26" width="168" height="50" rx="16" fill="#111311" />
            <rect x="166" y="64" width="128" height="7" rx="3.5" fill="#000" />
            <circle className="sc-blink" cx="292" cy="44" r="5" fill="#CCFF00" />
            <rect x="166" y="40" width="60" height="6" rx="3" fill="#3A3D37" />
            <g className="sc-fallcoin" style={{ ["--x" as string]: "-60px", ["--r" as string]: "-200deg", animationDelay: ".9s" }}>
              <circle cx="160" cy="90" r="9" fill="#FFB09C" stroke="#111311" strokeWidth="1.6" />
              <path d="M156 90h8" stroke="#111311" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            <g className="sc-fallcoin" style={{ ["--x" as string]: "70px", ["--r" as string]: "220deg", animationDelay: "1.1s" }}>
              <circle cx="300" cy="96" r="7" fill="#fff" stroke="#111311" strokeWidth="1.6" />
            </g>
            <g className="sc-fallcoin" style={{ ["--x" as string]: "40px", ["--r" as string]: "160deg", animationDelay: "1.3s" }}>
              <circle cx="320" cy="84" r="8" fill="#FFB09C" stroke="#111311" strokeWidth="1.6" />
              <path d="M316.5 84h7" stroke="#111311" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          </svg>
        ) : (
          <>
            {confetti.map((c, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="sc-confetti"
                style={{
                  background: c.color,
                  border: c.border,
                  ["--x" as string]: c.x,
                  ["--y" as string]: c.y,
                  ["--r" as string]: c.r,
                  animationDelay: c.delay,
                }}
              />
            ))}
            <svg width="100%" height="220" viewBox="0 0 460 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0">
              <ellipse cx="230" cy="208" rx="100" ry="7" fill="#D9F27A" />
              <g className="sc-dropin" style={{ animationDelay: ".2s" }}>
                <circle cx="212" cy="128" r="15" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
                <text x="212" y="133" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="11" fontWeight="700" fill="#111311">R$</text>
              </g>
              <g className="sc-dropin" style={{ animationDelay: ".55s" }}>
                <circle cx="244" cy="124" r="13" fill="#fff" stroke="#111311" strokeWidth="2" />
                <text x="244" y="128.5" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="10" fontWeight="700" fill="#111311">+</text>
              </g>
              <g className="sc-dropin" style={{ animationDelay: ".9s" }}>
                <circle cx="228" cy="126" r="14" fill="#DDF56A" stroke="#111311" strokeWidth="2" />
                <text x="228" y="130.5" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="10" fontWeight="700" fill="#111311">R$</text>
              </g>
              <g className="sc-squish" style={{ animationDelay: ".5s" }}>
                <path d="M172 132l78-30 16 30z" fill="#fff" stroke="#111311" strokeWidth="2" strokeLinejoin="round" />
                <rect x="156" y="130" width="148" height="76" rx="20" fill="#111311" />
                <path d="M174 150h50" stroke="#3A3D37" strokeWidth="4" strokeLinecap="round" />
                <rect x="262" y="154" width="56" height="32" rx="16" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
                <circle cx="280" cy="170" r="5" fill="#111311" />
              </g>
            </svg>
          </>
        )}
      </div>

      <div className="flex flex-col gap-4 px-[18px] pb-[calc(22px+env(safe-area-inset-bottom))] sm:px-6">
        {/* Selo + título */}
        <div className="relative -mt-7 flex items-center gap-3.5">
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" className="flex-none overflow-visible">
            <circle className="sc-ring" cx="32" cy="32" r="28" fill="none" stroke={isOut ? "#111311" : "#CCFF00"} strokeWidth="3" />
            <g className="sc-pop" style={{ animationDelay: ".15s" }}>
              <circle cx="32" cy="32" r="28" fill="#111311" stroke="#fff" strokeWidth="4" />
              <path className="sc-drawc" d="M20 33l8 8 16-17" fill="none" stroke="#CCFF00" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>
          <div className="sc-rise pt-[26px]" style={{ animationDelay: ".3s" }}>
            <McModalTitle className="m-0 text-[22px] font-semibold tracking-[-0.03em]">{title}</McModalTitle>
            <p className="mt-[3px] text-[13px] text-muted-foreground">
              {data.recurrence ? "As próximas entram sozinhas no extrato." : `Já está no extrato de ${monthName(data.date)}.`}
            </p>
          </div>
        </div>

        {/* Recibo */}
        <div className="sc-rise flex flex-col gap-2.5 rounded-2xl border border-dashed border-[#C8C8BE] px-4 py-3.5 dark:border-[#3A3D37]" style={{ animationDelay: ".45s" }}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-base font-semibold">{data.name}</span>
            <span className={cn("font-mono-num flex-none text-2xl font-bold tracking-[-0.04em]", isOut ? "text-[#A3301A] dark:text-[#FF8A73]" : "text-[#1E7A3C] dark:text-[#5AD69B]")}>
              {amountText}
            </span>
          </div>
          {data.recurrence && <p className="m-0 -mt-1 text-xs text-muted-foreground">{data.recurrence}</p>}
          {data.installments > 1 && (
            <p className="m-0 -mt-1 text-xs text-muted-foreground">
              Parcelado em <span className="font-mono-num">{data.installments}x</span> de{" "}
              <span className="font-mono-num">{brl(data.amount / data.installments)}</span>
            </p>
          )}
          <div className="grid grid-cols-3 gap-2 border-t border-dashed border-border pt-2.5">
            <span className="flex min-w-0 flex-col gap-1">
              <span className="eyebrow !text-[10px]">Categoria</span>
              <span className="flex items-center gap-1.5 text-[13px] font-medium">
                <span className="h-2 w-2 flex-none rounded-full" style={{ background: categoryColor(data.category) }} />
                <span className="truncate">{data.categoryLabel}</span>
              </span>
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="eyebrow !text-[10px]">{isOut ? "Pagamento" : "Tipo"}</span>
              <span className="flex items-center gap-1.5 text-[13px] font-medium">
                {isOut && data.paymentType ? (
                  <span className="grid h-[14px] w-[21px] flex-none place-items-center overflow-hidden [&_svg]:h-[14px] [&_svg]:w-auto [&_img]:h-[14px] [&_img]:w-auto">
                    <PaymentCardArt type={data.paymentType} />
                  </span>
                ) : null}
                <span className="truncate">{isOut ? data.paymentLabel : "Entrada"}</span>
              </span>
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="eyebrow !text-[10px]">Data</span>
              <span className="font-mono-num text-[13px] font-medium">{formatDateBR(data.date)}</span>
            </span>
          </div>
        </div>

        {/* Impacto no saldo */}
        {hasBalance && (
          <div
            className={cn(
              "sc-rise flex items-center gap-3 rounded-[14px] px-3.5 py-3",
              isOut ? "bg-[#FBE6E0] dark:bg-[#3A1D17]" : "bg-[#F1FFC2] dark:bg-[#232B0A]",
            )}
            style={{ animationDelay: ".6s" }}
          >
            <span className="eyebrow flex-none !text-[10px] !text-foreground/70">Saldo do mês</span>
            <span className="flex flex-1 flex-wrap items-center justify-end gap-2.5">
              <span className="font-mono-num relative text-[13px] text-muted-foreground">
                {signed(data.balanceBefore!)}
                <span className="sc-strike absolute -left-0.5 -right-0.5 top-1/2 h-[1.5px] bg-muted-foreground" />
              </span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
              <span className={cn("font-mono-num text-[15px] font-bold", data.balanceAfter! < 0 ? "text-[#A3301A] dark:text-[#FF8A73]" : "text-foreground")}>
                {signed(data.balanceAfter!)}
              </span>
            </span>
          </div>
        )}

        {/* Ações */}
        <div className="sc-rise flex gap-2" style={{ animationDelay: ".75s" }}>
          <McSecondaryButton type="button" icon={<span className="[&_svg]:h-4 [&_svg]:w-4">{plusIcon}</span>} onClick={onAddAnother}>
            Lançar outra
          </McSecondaryButton>
          <McPrimaryButton type="button" icon={arrowIcon} onClick={onViewStatement} className="flex-1">
            Ver no extrato
          </McPrimaryButton>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-muted">
            <div className="sc-timer h-full bg-foreground" />
          </div>
          <span className="text-[11px] text-muted-foreground">fecha sozinho</span>
        </div>
      </div>
    </McModal>
  )
}
