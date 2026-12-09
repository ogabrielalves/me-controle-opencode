import { neon, NeonQueryFunction } from "@neondatabase/serverless"
import { Pool } from "pg"

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined")
}

function isLocalUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === "localhost" || host === "127.0.0.1" || host === "::1"
  } catch {
    return false
  }
}

const globalForPg = global as unknown as { __mcPgPool?: Pool }

let run: (text: string, params: unknown[]) => Promise<any[]>

if (isLocalUrl(connectionString)) {
  const pool = globalForPg.__mcPgPool ?? new Pool({ connectionString })
  if (process.env.NODE_ENV !== "production") globalForPg.__mcPgPool = pool
  run = async (text, params) => (await pool.query(text, params as any[])).rows
} else {
  const sql: NeonQueryFunction<false, false> = neon(connectionString)
  run = async (text, params) => (await sql.query(text, params)) as any[]
}

export const db = {
  query: async (text: string, params: unknown[] = []) => {
    const rows = await run(text, params)
    return { rows }
  },
}
