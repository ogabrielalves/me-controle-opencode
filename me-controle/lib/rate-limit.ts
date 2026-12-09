type Bucket = { count: number; resetAt: number }
const buckets = new Map<string, Bucket>()

function prune(now: number) {
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k)
  }
}

export function rateLimit(key: string, max: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now()
  prune(now)

  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfter: 0 }
  }

  bucket.count += 1
  if (bucket.count > max) return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) }
  return { ok: true, retryAfter: 0 }
}

export function reserve(key: string, max: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now()
  prune(now)

  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfter: 0 }
  }
  if (bucket.count >= max) return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) }

  bucket.count += 1
  return { ok: true, retryAfter: 0 }
}

export function release(key: string) {
  const bucket = buckets.get(key)
  if (bucket && bucket.count > 0) bucket.count -= 1
}

export function clearKey(key: string) {
  buckets.delete(key)
}

export function clientIp(request: Request): string {
  if (process.env.VERCEL) {
    const vercel = request.headers.get("x-vercel-forwarded-for")
    if (vercel) return vercel.split(",")[0].trim()
  }
  if (process.env.VERCEL || process.env.TRUST_PROXY === "1") {
    const real = request.headers.get("x-real-ip")
    if (real) return real.trim()
    const parts = request.headers.get("x-forwarded-for")?.split(",")
    const last = parts?.[parts.length - 1]?.trim()
    if (last) return last
  }
  return "direct"
}
