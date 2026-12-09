import { readFileSync } from "node:fs"
import { spawn } from "node:child_process"

const env = { ...process.env }
for (const line of readFileSync(".env.development.local", "utf8").split(/\r?\n/)) {
  const m = /^([A-Z_]+)=(.*)$/.exec(line)
  if (m) env[m[1]] = m[2].trim()
}

for (const key of ["DATABASE_URL"]) {
  const host = (() => { try { return new URL(env[key]).hostname } catch { return "" } })()
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    console.error(`Recusado: ${key} não aponta para localhost.`)
    process.exit(1)
  }
}

const child = spawn("npx", ["next", "dev"], { env, stdio: "inherit", shell: true })
child.on("exit", (code) => process.exit(code ?? 0))
