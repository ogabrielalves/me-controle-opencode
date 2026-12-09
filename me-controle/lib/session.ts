import { SignJWT, jwtVerify } from "jose"
import { NextResponse, type NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

export const SESSION_COOKIE = "mc_session"
const SESSION_MAX_AGE = 60 * 60 * 24 * 7

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET não definido ou muito curto (mínimo 32 caracteres)")
  }
  return new TextEncoder().encode(secret)
}

export async function createSessionToken(userId: string, version: number): Promise<string> {
  return new SignJWT({ ver: version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret())
}

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, { ...cookieBase, maxAge: SESSION_MAX_AGE })
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", { ...cookieBase, maxAge: 0 })
}

export async function startSession(response: NextResponse, userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { session_version: true } })
  setSessionCookie(response, await createSessionToken(userId, user?.session_version ?? 0))
}

export async function revokeSessions(userId: string) {
  await prisma.user.update({ where: { id: userId }, data: { session_version: { increment: 1 } } })
}

export type SessionUser = { id: string; role: string }

function readToken(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") ?? ""
  const match = cookieHeader.split(/;\s*/).find((part) => part.startsWith(`${SESSION_COOKIE}=`))
  return match ? match.slice(SESSION_COOKIE.length + 1) || null : null
}

export async function getSessionUser(request: NextRequest | Request): Promise<SessionUser | null> {
  try {
    const token = readToken(request)
    if (!token) return null

    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] })
    if (!payload.sub || typeof payload.ver !== "number") return null

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, session_version: true },
    })
    if (!user || user.session_version !== payload.ver) return null
    return { id: user.id, role: user.role ?? "user" }
  } catch {
    return null
  }
}

const unauthorized = () => NextResponse.json({ error: "Não autenticado" }, { status: 401 })
const forbidden = () => NextResponse.json({ error: "Acesso negado" }, { status: 403 })

export function csrfGuard(request: Request, options: { allowEmptyBody?: boolean } = {}): NextResponse | null {
  const method = request.method.toUpperCase()
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null

  const host = request.headers.get("host")
  const origin = request.headers.get("origin")
  if (origin) {
    let originHost = ""
    try {
      originHost = new URL(origin).host
    } catch {}
    if (!host || originHost !== host) {
      return NextResponse.json({ error: "Origem não permitida" }, { status: 403 })
    }
  } else {
    const site = request.headers.get("sec-fetch-site")
    if (site && site !== "same-origin" && site !== "none") {
      return NextResponse.json({ error: "Origem não permitida" }, { status: 403 })
    }
  }

  if (method === "POST" || method === "PATCH" || method === "PUT") {
    const length = request.headers.get("content-length")
    const isEmpty = (length === null || length === "0") && !request.headers.has("transfer-encoding")
    const type = request.headers.get("content-type") ?? ""
    if (!(options.allowEmptyBody && isEmpty) && !type.toLowerCase().startsWith("application/json")) {
      return NextResponse.json({ error: "Content-Type deve ser application/json" }, { status: 415 })
    }
  }
  return null
}

export async function requireUser(request: NextRequest | Request): Promise<SessionUser | NextResponse> {
  const blocked = csrfGuard(request)
  if (blocked) return blocked
  const user = await getSessionUser(request)
  return user ?? unauthorized()
}

export async function requireAdmin(request: NextRequest | Request): Promise<SessionUser | NextResponse> {
  const blocked = csrfGuard(request)
  if (blocked) return blocked
  const user = await getSessionUser(request)
  if (!user) return unauthorized()
  if (user.role !== "admin") return forbidden()
  return user
}
