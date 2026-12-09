import { Decimal } from "@prisma/client/runtime/library"

export interface User {
  id: string
  email: string
  name: string
  role: string
  salary: Decimal | null
  created_at: string | Date
  last_transaction_at?: string | Date | null
  last_transaction_name?: string | null
}
