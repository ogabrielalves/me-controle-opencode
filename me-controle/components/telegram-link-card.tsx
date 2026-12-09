"use client"

import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/lib/auth-context"

const BOT_NAME = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || "NomeDoBot"

type LinkStatus = {
  linked: boolean
  telegramId: string | null
}

type GeneratedCode = {
  code: string
  expiresAt: string
}

function formatTimeLeft(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

function ConfettiBurst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 18 }, (_, index) => ({
        id: index,
        left: Math.random() * 140 - 70,
        delay: Math.random() * 0.25,
        rotate: Math.random() * 160 - 80,
        size: 6 + Math.random() * 6,
        color: ["#CCFF00", "#DDF56A", "#FFFFFF", "#FFB09C", "#2AABEE"][index % 5],
      })),
    [],
  )

  return (
    <div className="pointer-events-none absolute left-1/2 top-0 h-0 w-0">
      {pieces.map((piece) => (
        <span
          key={piece.id}
          className="confetti-piece"
          style={{
            left: piece.left,
            width: piece.size,
            height: piece.size * 1.4,
            background: piece.color,
            animationDelay: `${piece.delay}s`,
            transform: `rotate(${piece.rotate}deg)`,
          }}
          aria-hidden="true"
        />
      ))}
    </div>
  )
}

export function TelegramLinkCard() {
  const { user } = useAuth()
  const userId = user?.id

  const [status, setStatus] = useState<LinkStatus>({ linked: false, telegramId: null })
  const [generated, setGenerated] = useState<GeneratedCode | null>(null)
  const [timeLeftMs, setTimeLeftMs] = useState(0)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)

  const expiresAtMs = generated ? new Date(generated.expiresAt).getTime() : 0
  const isExpired = generated ? timeLeftMs <= 0 : false

  useEffect(() => {
    if (!generated) {
      setTimeLeftMs(0)
      return
    }

    const tick = () => {
      setTimeLeftMs(Math.max(0, expiresAtMs - Date.now()))
    }

    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [generated, expiresAtMs])

  useEffect(() => {
    if (!userId || status.linked) return

    let active = true

    const fetchStatus = async () => {
      try {
        const response = await fetch(`/api/telegram/status`)
        if (!response.ok) return
        const data = (await response.json()) as { linked: boolean }
        if (!active) return
        if (data.linked && !status.linked) {
          setShowSuccess(true)
          setGenerated(null)
          setTimeLeftMs(0)
          setTimeout(() => setShowSuccess(false), 2500)
        }
        setStatus({ linked: data.linked, telegramId: null })
      } catch {
        // Silencioso para evitar ruido durante polling
      }
    }

    fetchStatus()
    const interval = setInterval(fetchStatus, 5000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [userId, status.linked])

  const handleGenerate = async () => {
    if (!userId) return
    setIsGenerating(true)
    setError(null)

    try {
      const response = await fetch("/api/telegram/generate-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data?.error || "Falha ao gerar codigo")
      }

      const data = (await response.json()) as GeneratedCode
      setGenerated(data)
      setTimeLeftMs(new Date(data.expiresAt).getTime() - Date.now())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao gerar codigo")
    } finally {
      setIsGenerating(false)
    }
  }

  if (!userId) {
    return (
      <section className="rounded-[20px] border border-dashed bg-card p-6">
        <h2 className="m-0 text-lg font-semibold">Telegram</h2>
        <p className="mt-1 text-sm text-muted-foreground">Entre para vincular sua conta ao bot.</p>
      </section>
    )
  }

  const codeActive = generated && !isExpired

  return (
    <section
      aria-label="Telegram"
      className="mc-rise relative flex flex-wrap overflow-hidden rounded-[20px] border bg-card"
      style={{ animationDelay: "80ms" }}
    >
      {/* Ilustração */}
      <div className="relative grid min-h-[260px] flex-[1_1_420px] place-items-center bg-[#111311] p-6 md:min-h-[360px]">
        <svg width="100%" height="320" viewBox="0 0 440 320" aria-hidden="true" className="max-w-[460px]">
          <g className="mc-cloud">
            <path d="M300 70c0-10 8-18 18-18 6 0 11 3 14 7 2-1 5-2 8-2 9 0 16 7 16 16H300z" fill="#1E211D" />
          </g>
          <g className="mc-cloud" style={{ animationDuration: "12s" }}>
            <path d="M60 230c0-8 7-15 15-15 5 0 9 2 12 6 2-1 4-1 6-1 8 0 14 6 14 14H60z" fill="#1E211D" />
          </g>
          <path className="mc-march" d="M40 260C110 250 120 160 190 170s90 70 160-10" fill="none" stroke="#3A3D37" strokeWidth="2" strokeDasharray="6 10" strokeLinecap="round" />
          <rect x="18" y="232" width="92" height="56" rx="14" fill="#fff" />
          <rect x="30" y="246" width="54" height="7" rx="3.5" fill="#111311" />
          <rect x="30" y="261" width="34" height="7" rx="3.5" fill="#CCFF00" stroke="#111311" strokeWidth="1" />
          <path d="M30 288l-6 10 18-10z" fill="#fff" />
          <g className="mc-fly">
            <path d="M336 112l78-40-26 92-22-28-34 12z" fill="#CCFF00" stroke="#111311" strokeWidth="2" strokeLinejoin="round" />
            <path d="M366 136l48-64-58 52z" fill="#A8D600" stroke="#111311" strokeWidth="2" strokeLinejoin="round" />
            <path d="M366 136l-2 26 12-14" fill="#8FB800" stroke="#111311" strokeWidth="2" strokeLinejoin="round" />
          </g>
          <g transform="translate(300 200)">
            <rect width="120" height="74" rx="14" fill="#fff" />
            <circle cx="22" cy="24" r="10" fill="#111311" />
            <path d="M17 24l3.5 3.5L27 21" fill="none" stroke="#CCFF00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="40" y="18" width="62" height="6" rx="3" fill="#111311" />
            <rect x="40" y="30" width="40" height="6" rx="3" fill="#DCDCD2" />
            <rect x="14" y="48" width="92" height="14" rx="7" fill="#F2F2EC" />
            <text x="60" y="58.5" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="9" fontWeight="600" fill="#111311">
              R$ 30,00
            </text>
          </g>
        </svg>
        {showSuccess ? <ConfettiBurst /> : null}
      </div>

      {/* Conteúdo */}
      <div className="flex flex-[1_1_420px] flex-col gap-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#2AABEE]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
              <path d="M20.7 4.3L2.9 11.2c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 1.7 5.4c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.2c.3-1.3-.5-1.8-1.5-1.5zM9.6 14.2l8.2-7.4-6.5 8.3-.3 3.3z" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-2xl font-semibold tracking-[-0.03em]">Telegram</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">Bot de lançamentos e comandos rápidos</p>
          </div>
          {status.linked ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-[#E3F3E8] px-3 py-1.5 text-[13px] font-semibold text-[#17612F]">
              <span className="mc-ping h-2 w-2 rounded-full bg-[#1E7A3C]" />
              Vinculado
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-[13px] font-semibold text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-muted-foreground/60" />
              Não vinculado
            </span>
          )}
        </div>

        <p className="m-0 text-[15px] leading-[1.55] text-foreground/90">
          Mande uma mensagem do jeito que você falaria e o bot entende o valor, a categoria e a forma de pagamento, e
          lança direto no seu extrato.
        </p>

        {/* Exemplo de conversa */}
        <div className="flex flex-col gap-2.5 rounded-2xl bg-[#EAEFE6] p-4 text-[#111311] dark:bg-[#1D241C] dark:text-foreground">
          <span className="eyebrow text-center">exemplo</span>
          <div className="mc-msg max-w-[78%] self-end rounded-[14px_14px_4px_14px] bg-[#DCF8C6] px-3 py-2.5 text-sm text-[#111311] dark:bg-[#2B4A35] dark:text-foreground">
            almoço 30 no crédito
            <span className="font-mono-num mt-1 block text-right text-[10px] text-[#5D6159] dark:text-[#A9AEA4]">19:02</span>
          </div>
          <div
            className="mc-msg flex max-w-[86%] flex-col gap-2 self-start rounded-[14px_14px_14px_4px] bg-white p-3 text-sm text-[#111311] dark:bg-card dark:text-foreground"
            style={{ animationDelay: ".6s" }}
          >
            <span className="flex items-center gap-2 font-semibold">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[#111311]">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#CCFF00" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5 9-10" />
                </svg>
              </span>
              Lançado no extrato
            </span>
            <span className="grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1 text-[13px]">
              <span className="text-[#5D6159] dark:text-[#A9AEA4]">Descrição</span>
              <span>Almoço</span>
              <span className="text-[#5D6159] dark:text-[#A9AEA4]">Valor</span>
              <span className="font-mono-num">R$ 30,00</span>
              <span className="text-[#5D6159] dark:text-[#A9AEA4]">Categoria</span>
              <span>Alimentação</span>
              <span className="text-[#5D6159] dark:text-[#A9AEA4]">Pagamento</span>
              <span>Crédito</span>
            </span>
          </div>
        </div>

        {/* Vinculação */}
        {status.linked ? (
          <div className="rounded-2xl bg-[#E3F3E8] px-4 py-3 text-sm text-[#17612F] dark:bg-[#12301F] dark:text-[#5AD69B]">
            Conta vinculada com sucesso.
          </div>
        ) : (
          <div className="mt-auto flex flex-col gap-3">
            {codeActive ? (
              <>
                <div className="rounded-2xl border border-dashed border-foreground/40 bg-lime/30 px-4 py-5 text-center">
                  <div className="font-mono-num text-[32px] font-bold tracking-[0.2em]">{generated!.code}</div>
                  <div className="mt-1.5 text-xs text-muted-foreground">Expira em {formatTimeLeft(timeLeftMs)}</div>
                </div>
                <div className="rounded-2xl bg-[#111311] px-4 py-3 text-sm text-white">
                  Abra o bot @{BOT_NAME} no Telegram e envie:{" "}
                  <span className="font-mono-num font-semibold text-lime">/vincular {generated!.code}</span>
                </div>
              </>
            ) : (
              <p className="m-0 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
                Gere um código temporário para vincular seu Telegram.
              </p>
            )}

            {isExpired ? (
              <div className="rounded-2xl bg-warning-bg px-4 py-3 text-xs text-warning">
                Código expirado. Gere um novo para continuar.
              </div>
            ) : null}

            {error ? (
              <div className="rounded-2xl bg-[#FBEAE5] px-4 py-3 text-xs text-[#A3301A] dark:bg-destructive/10 dark:text-destructive">
                {error}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex min-h-11 items-center justify-center gap-2.5 rounded-full bg-foreground px-[18px] text-sm font-medium text-background hover:bg-foreground/85 disabled:opacity-60"
              >
                {isGenerating ? "Gerando…" : codeActive ? "Gerar novo código" : "Gerar código de vinculação"}
              </button>
              <a
                href={`https://t.me/${BOT_NAME}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2.5 rounded-full border border-input bg-card px-[18px] text-sm font-medium hover:bg-muted"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
                </svg>
                Abrir bot no Telegram
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
