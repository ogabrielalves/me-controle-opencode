"use client"

import { cn } from "@/lib/utils"
import { CategoryIcon } from "@/components/category-icon"

const MERCHANT_ICONS: Array<{ match: RegExp; src: string; alt: string }> = [
  { match: /uber|99\s*pop|99\s*taxi/i, src: "/merchants/uber-badge.svg", alt: "Uber" },
  { match: /qr\s*-?\s*code|metro/i, src: "/merchants/qr-code-glass.svg", alt: "QR Code" },
  { match: /netflix/i, src: "/merchants/netflix-icon-svgrepo-com.svg", alt: "Netflix" },
  { match: /spotify/i, src: "/merchants/spotify-color-svgrepo-com.svg", alt: "Spotify" },
  { match: /i\s*-?\s*food/i, src: "/merchants/ifood-logo.svg", alt: "iFood" },
  { match: /mc\s*donald/i, src: "/merchants/mcdonald-s-15-logo-svgrepo-com.svg", alt: "McDonald's" },
  { match: /\bprime\b/i, src: "/merchants/amazon-prime.svg", alt: "Prime" },
  { match: /amazon/i, src: "/merchants/amazon-icon-logo-svgrepo-com.svg", alt: "Amazon" },
  { match: /apple\s*tv/i, src: "/merchants/apple-tv.svg", alt: "Apple TV" },
  { match: /apple|itunes|app\s*store|icloud/i, src: "/merchants/apple-black-logo-svgrepo-com.svg", alt: "Apple" },
  { match: /airbnb/i, src: "/merchants/airbnb-svgrepo-com.svg", alt: "Airbnb" },
  { match: /\bvivo\b/i, src: "/merchants/vivo.svg", alt: "Vivo" },
  { match: /discloud/i, src: "/merchants/discloud.svg", alt: "Discloud" },
  { match: /nike/i, src: "/merchants/nike.svg", alt: "Nike" },
  { match: /youtube/i, src: "/merchants/youtube.svg", alt: "YouTube" },
  { match: /disney/i, src: "/merchants/disney-plus.svg", alt: "Disney+" },
  { match: /mercado\s*pago/i, src: "/merchants/mercado-pago.svg", alt: "Mercado Pago" },
  { match: /mercado\s*livre/i, src: "/merchants/mercado-libre.svg", alt: "Mercado Livre" },
  { match: /nubank|nu\s*bank/i, src: "/merchants/nubank.svg", alt: "Nubank" },
  { match: /ita[uú]/i, src: "/merchants/itau.svg", alt: "Itaú" },
  { match: /total\s*-?\s*pass/i, src: "/merchants/totalpass.svg", alt: "TotalPass" },
  { match: /\bpier\b/i, src: "/merchants/pier.svg", alt: "Pier" },
]

const GENERIC_ICON = { src: "/merchants/generico.svg", alt: "Transação" }

const DIACRITICS_RANGE = new RegExp("[\\u0300-\\u036f]", "g")

function normalize(value: string): string {
  return value.normalize("NFD").replace(DIACRITICS_RANGE, "")
}

export function matchMerchantIcon(name: string): { src: string; alt: string } {
  const normalized = normalize(name || "")
  const found = MERCHANT_ICONS.find((entry) => entry.match.test(normalized))
  return found ?? GENERIC_ICON
}

export function hasMerchantIcon(name: string): boolean {
  return matchMerchantIcon(name) !== GENERIC_ICON
}

/** Logo da marca quando o nome da transação é reconhecido; senão o ícone da categoria. */
export function TransactionAvatar({
  name,
  category,
  className,
}: {
  name: string
  category: string
  className?: string
}) {
  if (!hasMerchantIcon(name)) {
    return <CategoryIcon category={category} className={className} />
  }
  const icon = matchMerchantIcon(name)
  return (
    <span
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-border/70 bg-white dark:bg-[#F2F2EC]",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon.src} alt={icon.alt} className="h-[58%] w-[58%] object-contain" />
    </span>
  )
}

export function TransactionIcon({
  name,
  className,
  imgClassName,
}: {
  name: string
  className?: string
  imgClassName?: string
}) {
  const icon = matchMerchantIcon(name)

  return (
    <span className={cn("grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-muted", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon.src} alt={icon.alt} className={cn("h-[20px] w-[20px] object-contain", imgClassName)} />
    </span>
  )
}
