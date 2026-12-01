import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

export const VISITS_TIME_ZONE = "America/Argentina/Buenos_Aires"

let tableReady: Promise<unknown> | null = null

/**
 * Crea la tabla la primera vez que se usa en cada instancia del servidor, así
 * funciona en cualquier base sin pasos manuales. Es un solo "IF NOT EXISTS".
 */
export function ensureVisitsTable() {
  tableReady ??= (async () => {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS visits (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        visitor_id text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        path text NOT NULL,
        country text,
        region text,
        city text,
        source text NOT NULL,
        referrer_host text,
        device text NOT NULL
      )
    `)
    await db.execute(sql`CREATE INDEX IF NOT EXISTS visits_created_at_idx ON visits (created_at)`)
  })().catch((error) => {
    tableReady = null
    throw error
  })
  return tableReady
}

const BOT_PATTERN =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|go-http|vercel|axios|node-fetch/i

export function isBot(userAgent: string) {
  return !userAgent || BOT_PATTERN.test(userAgent)
}

export function detectDevice(userAgent: string) {
  if (/ipad|tablet/i.test(userAgent)) return "Tablet"
  if (/mobile|android|iphone|ipod/i.test(userAgent)) return "Celular"
  return "Computadora"
}

const SOURCE_BY_HOST: Array<[RegExp, string]> = [
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|m\.facebook\.com)$/, "Facebook"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)google\.[a-z.]+$/, "Google"],
  [/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com)$/, "Buscadores"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, "Pinterest"],
  [/(^|\.)(mercadolibre\.[a-z.]+|mercadopago\.[a-z.]+)$/, "Mercado Libre / Pago"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X / Twitter"],
]

const SOURCE_BY_UTM: Record<string, string> = {
  ig: "Instagram",
  instagram: "Instagram",
  fb: "Facebook",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  wa: "WhatsApp",
  google: "Google",
  tiktok: "TikTok",
}

export function classifySource({
  referrerHost,
  utmSource,
  userAgent,
  ownHost,
}: {
  referrerHost: string | null
  utmSource: string | null
  userAgent: string
  ownHost: string | null
}) {
  const utm = utmSource?.trim().toLowerCase()
  if (utm) return SOURCE_BY_UTM[utm] ?? utm.slice(0, 40)

  if (referrerHost && referrerHost !== ownHost) {
    for (const [pattern, label] of SOURCE_BY_HOST) {
      if (pattern.test(referrerHost)) return label
    }
    return referrerHost
  }

  // Los navegadores internos de Instagram y Facebook casi nunca mandan referrer,
  // pero sí se identifican en el user agent.
  if (/instagram/i.test(userAgent)) return "Instagram"
  if (/FBAN|FBAV|FB_IAB/i.test(userAgent)) return "Facebook"

  return "Directo"
}

/** Códigos ISO 3166-2 de las provincias argentinas, como los manda Vercel. */
const AR_REGIONS: Record<string, string> = {
  A: "Salta",
  B: "Buenos Aires",
  C: "CABA",
  D: "San Luis",
  E: "Entre Ríos",
  F: "La Rioja",
  G: "Santiago del Estero",
  H: "Chaco",
  J: "San Juan",
  K: "Catamarca",
  L: "La Pampa",
  M: "Mendoza",
  N: "Misiones",
  P: "Formosa",
  Q: "Neuquén",
  R: "Río Negro",
  S: "Santa Fe",
  T: "Tucumán",
  U: "Chubut",
  V: "Tierra del Fuego",
  W: "Corrientes",
  X: "Córdoba",
  Y: "Jujuy",
  Z: "Santa Cruz",
}

export function regionName(country: string | null, region: string | null) {
  if (!region) return null
  if (country === "AR") return AR_REGIONS[region] ?? region
  return region
}
