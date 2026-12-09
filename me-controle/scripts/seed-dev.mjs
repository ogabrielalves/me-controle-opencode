import { readFileSync, existsSync } from "node:fs"
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

if (existsSync(".env.development.local")) {
  for (const line of readFileSync(".env.development.local", "utf8").split(/\r?\n/)) {
    const m = /^DATABASE_URL=(.*)$/.exec(line)
    if (m) process.env.DATABASE_URL = m[1].trim()
  }
}

const url = process.env.DATABASE_URL ?? ""
const host = (() => { try { return new URL(url).hostname } catch { return "" } })()
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  console.error("Recusado: DATABASE_URL não é localhost. O seed só roda no banco local.")
  process.exit(1)
}

const prisma = new PrismaClient()
const PASSWORD = "Teste@12345"

const users = [
  { email: "admin@local.test", name: "Admin Local", role: "admin", salary: 5000 },
  { email: "user1@local.test", name: "Usuário Um", role: "user", salary: 3000 },
  { email: "user2@local.test", name: "Usuário Dois", role: "user", salary: 4000 },
]

const hash = await bcrypt.hash(PASSWORD, 12)
for (const u of users) {
  const row = await prisma.user.upsert({
    where: { email: u.email },
    update: { password_hash: hash, role: u.role },
    create: { ...u, password_hash: hash },
  })
  const count = await prisma.userExpense.count({ where: { user_id: row.id } })
  if (count === 0) {
    const today = new Date().toISOString().slice(0, 10)
    await prisma.userExpense.createMany({
      data: [
        { user_id: row.id, type: "income", name: `Salário (${u.name})`, amount: u.salary, category: "Salário", expense_date: new Date(today) },
        { user_id: row.id, type: "expense", name: `Mercado (${u.name})`, amount: 150.5, category: "Alimentação", payment_type: "debit", expense_date: new Date(today) },
      ],
    })
  }
}
console.log(`Seed ok: ${users.length} usuários. Senha de todos: ${PASSWORD}`)
await prisma.$disconnect()
