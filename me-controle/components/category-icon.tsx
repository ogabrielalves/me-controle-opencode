"use client"

import {
  Award,
  Banknote,
  Briefcase,
  Bus,
  Car,
  Fuel,
  Gift,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  MoreHorizontal,
  PawPrint,
  Plane,
  Popcorn,
  Receipt,
  Repeat,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Undo2,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { CategoryKey } from "@/constants/categoryLabels"

export const categoryIcons: Record<CategoryKey, LucideIcon> = {
  food: Utensils,
  subscriptions: Repeat,
  home: Home,
  shopping: ShoppingBag,
  bills: Receipt,
  personalCare: Sparkles,
  charity: HeartHandshake,
  education: GraduationCap,
  gasoline: Fuel,
  taxes: Landmark,
  investments: TrendingUp,
  entertainment: Popcorn,
  other: MoreHorizontal,
  pets: PawPrint,
  gifts: Gift,
  health: HeartPulse,
  work: Briefcase,
  transport: Bus,
  uber: Car,
  travel: Plane,
  bonus: Award,
  freelance: Laptop,
  otherIncome: Wallet,
  giftIncome: Gift,
  refund: Undo2,
  investmentIncome: TrendingUp,
  salaryExtra: Banknote,
  sales: Tag,
}

const RED = { c: "#B93A22", s: "#F7E3DD" }
const BLUE = { c: "#2F5BD3", s: "#E2E8FA" }
const NAVY = { c: "#26307A", s: "#E3E5F1" }
const GREEN = { c: "#2B7A4B", s: "#DFF0E5" }
const GOLD = { c: "#9A700A", s: "#F6EED3" }
const INK = { c: "#111311", s: "#E9E9E3" }
const ORANGE = { c: "#B4500E", s: "#FBE8DA" }
const GREY = { c: "#5D6159", s: "#F2F2EC" }
const INCOME = { c: "#1E7A3C", s: "#E3F3E8" }

/** Paleta de categorias do design: cor do ícone (c) e fundo suave (s). */
export const categoryPalette: Record<CategoryKey, { c: string; s: string }> = {
  food: ORANGE,
  subscriptions: GREEN,
  home: BLUE,
  shopping: NAVY,
  bills: RED,
  personalCare: GOLD,
  charity: RED,
  education: NAVY,
  gasoline: GOLD,
  taxes: GREY,
  investments: GREEN,
  entertainment: GOLD,
  other: GREY,
  pets: ORANGE,
  gifts: NAVY,
  health: BLUE,
  work: GREY,
  transport: INK,
  uber: INK,
  travel: BLUE,
  bonus: INCOME,
  freelance: INCOME,
  otherIncome: INCOME,
  giftIncome: INCOME,
  refund: INCOME,
  investmentIncome: INCOME,
  salaryExtra: INCOME,
  sales: INCOME,
}

export function categoryColor(category: string) {
  return (categoryPalette[category as CategoryKey] ?? GREY).c
}

export function CategoryIcon({
  category,
  className,
  iconClassName,
}: {
  category: string
  className?: string
  iconClassName?: string
}) {
  const key = category as CategoryKey
  const Icon = categoryIcons[key] || MoreHorizontal
  const pal = categoryPalette[key] ?? GREY

  return (
    <span
      className={cn("cat-chip grid h-9 w-9 shrink-0 place-items-center rounded-[10px]", className)}
      style={{ ["--cat-c" as string]: pal.c, ["--cat-s" as string]: pal.s }}
    >
      <Icon className={cn("h-[18px] w-[18px]", iconClassName)} strokeWidth={1.8} />
    </span>
  )
}
