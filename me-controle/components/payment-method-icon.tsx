"use client"

import { TrendingUp } from "lucide-react"

type PaymentType = "credit" | "debit" | "pix" | "cash" | null | undefined | string

interface PaymentMethodIconProps {
  paymentType: PaymentType
  className?: string
}

export function PaymentMethodIcon({ paymentType, className = "h-4 w-4" }: PaymentMethodIconProps) {
  switch (paymentType) {
    case "credit":
      return <img src="/credit-card-icon.svg" alt="" aria-hidden="true" className={className} />
    case "debit":
      return <img src="/debit-card-icon.svg" alt="" aria-hidden="true" className={className} />
    case "pix":
      return <img src="/pix.svg" alt="" aria-hidden="true" className={className} />
    case "cash":
      return <img src="/money-icon.svg" alt="" aria-hidden="true" className={className} />
    case null:
    case undefined:
      return <TrendingUp className={className} aria-hidden="true" />
    default:
      return <TrendingUp className={className} aria-hidden="true" />
  }
}
