import { cookies } from "next/headers"
import { db } from "@/lib/db"
import { visits } from "@/lib/db/schema"
import { SESSION_COOKIE, isAdminEmail, verifyToken } from "@/lib/auth"
import { classifySource, detectDevice, ensureVisitsTable, isBot } from "@/lib/visits"

export const runtime = "nodejs"

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

function safeDecode(value: string | null) {
  if (!value) return null
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export async function POST(request: Request) {
  const noContent = new Response(null, { status: 204 })

  try {
    const userAgent = request.headers.get("user-agent") ?? ""
    if (isBot(userAgent)) return noContent

    // Las visitas del dueño navegando la tienda con la sesión de admin no cuentan.
    const adminEmail = await verifyToken((await cookies()).get(SESSION_COOKIE)?.value)
    if (adminEmail && isAdminEmail(adminEmail)) return noContent

    const body = await request.json().catch(() => null)
    const visitorId = cleanText(body?.visitorId, 64)
    const path = cleanText(body?.path, 200)
    if (!visitorId || !path.startsWith("/") || path.startsWith("/admin") || path.startsWith("/api")) {
      return noContent
    }

    let referrerHost: string | null = null
    const referrer = cleanText(body?.referrer, 500)
    if (referrer) {
      try {
        referrerHost = new URL(referrer).hostname.replace(/^www\./, "")
      } catch {
        referrerHost = null
      }
    }

    const ownHost = request.headers.get("host")?.replace(/^www\./, "").split(":")[0] ?? null
    const source = classifySource({
      referrerHost,
      utmSource: cleanText(body?.utm, 60) || null,
      userAgent,
      ownHost,
    })

    await ensureVisitsTable()
    await db.insert(visits).values({
      visitorId,
      path,
      country: request.headers.get("x-vercel-ip-country"),
      region: request.headers.get("x-vercel-ip-country-region"),
      city: safeDecode(request.headers.get("x-vercel-ip-city")),
      source,
      referrerHost,
      device: detectDevice(userAgent),
    })
  } catch (error) {
    // El conteo de visitas nunca debe romper la tienda.
    console.error("[track] no se pudo registrar la visita", error)
  }

  return noContent
}
