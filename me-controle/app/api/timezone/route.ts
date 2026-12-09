export async function GET() {
  const now = new Date()

  return Response.json({
    iso: now.toISOString(),
    local: now.toString(),
    timezoneOffsetInMinutes: now.getTimezoneOffset(),
  })
}