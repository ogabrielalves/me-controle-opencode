export function formatToBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value)
}

export function parseBRL(value: string): number {
  // Remove currency symbol and spaces
  const cleanValue = value.replace(/[R$\s]/g, "")

  // Replace comma with dot for decimal separator
  const normalizedValue = cleanValue.replace(",", ".")

  // Parse as float
  const parsed = Number.parseFloat(normalizedValue)

  return isNaN(parsed) ? 0 : parsed
}

// New improved currency input formatting
export function formatCurrencyInput(value: string): string {
  // Remove all non-numeric characters
  const numericValue = value.replace(/\D/g, "")

  if (!numericValue) return ""

  // Convert to number
  const numberValue = Number.parseFloat(numericValue) / 100

  // Format as BRL
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numberValue)
}

// Parse currency input back to number
export function parseCurrencyInput(value: string): number {
  if (!value) return 0

  // Remove currency symbol, spaces, and dots (thousands separator)
  const cleanValue = value
    .replace(/[R$\s]/g, "")
    .replace(/\./g, "")
    .replace(",", ".")

  const parsed = Number.parseFloat(cleanValue)
  return isNaN(parsed) ? 0 : parsed
}

export function formatInputToBRL(value: string): string {
  // Remove all non-numeric characters
  const numericValue = value.replace(/\D/g, "")

  // Convert to number and divide by 100 to get decimal places
  const numberValue = Number.parseFloat(numericValue) / 100

  if (isNaN(numberValue) || numberValue === 0) {
    return "R$ 0,00"
  }

  return formatToBRL(numberValue)
}
