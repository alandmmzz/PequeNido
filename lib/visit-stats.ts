import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { VISITS_TIME_ZONE, ensureVisitsTable, regionName } from "@/lib/visits"

export type StatRow = { label: string; visits: number; visitors: number }
export type DayRow = { date: string; visits: number; visitors: number }

export type VisitStats = {
  days: number
  totalVisits: number
  uniqueVisitors: number
  todayVisits: number
  daily: DayRow[]
  sources: StatRow[]
  countries: StatRow[]
  cities: StatRow[]
  devices: StatRow[]
}

type RawRow = Record<string, unknown>

async function rows(query: ReturnType<typeof sql>) {
  const result = await db.execute(query)
  return result.rows as RawRow[]
}

const num = (value: unknown) => Number(value ?? 0)

function dayKey(date: Date) {
  // en-CA devuelve YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: VISITS_TIME_ZONE }).format(date)
}

/** Solo se llama desde páginas del admin, que ya están protegidas por el middleware. */
export async function getVisitStats(days: number): Promise<VisitStats> {
  await ensureVisitsTable()

  const since = sql`now() - make_interval(days => ${days})`
  const local = sql`(created_at AT TIME ZONE ${VISITS_TIME_ZONE})`

  const [totals, dailyRows, sourceRows, countryRows, cityRows, deviceRows] = await Promise.all([
    rows(sql`
      SELECT count(*) AS visits, count(DISTINCT visitor_id) AS visitors
      FROM visits WHERE created_at >= ${since}
    `),
    rows(sql`
      SELECT to_char(${local}::date, 'YYYY-MM-DD') AS day,
             count(*) AS visits, count(DISTINCT visitor_id) AS visitors
      FROM visits WHERE created_at >= ${since}
      GROUP BY 1
    `),
    rows(sql`
      SELECT source AS label, count(*) AS visits, count(DISTINCT visitor_id) AS visitors
      FROM visits WHERE created_at >= ${since}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 10
    `),
    rows(sql`
      SELECT coalesce(country, '??') AS label, count(*) AS visits, count(DISTINCT visitor_id) AS visitors
      FROM visits WHERE created_at >= ${since}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 10
    `),
    rows(sql`
      SELECT city, country, region, count(*) AS visits, count(DISTINCT visitor_id) AS visitors
      FROM visits WHERE created_at >= ${since} AND city IS NOT NULL
      GROUP BY 1, 2, 3 ORDER BY 4 DESC LIMIT 10
    `),
    rows(sql`
      SELECT device AS label, count(*) AS visits, count(DISTINCT visitor_id) AS visitors
      FROM visits WHERE created_at >= ${since}
      GROUP BY 1 ORDER BY 2 DESC
    `),
  ])

  const byDay = new Map(dailyRows.map((row) => [String(row.day), row]))
  const daily: DayRow[] = []
  const now = Date.now()
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(new Date(now - i * 86_400_000))
    const row = byDay.get(key)
    daily.push({ date: key, visits: num(row?.visits), visitors: num(row?.visitors) })
  }

  const toRow = (row: RawRow): StatRow => ({
    label: String(row.label),
    visits: num(row.visits),
    visitors: num(row.visitors),
  })

  return {
    days,
    totalVisits: num(totals[0]?.visits),
    uniqueVisitors: num(totals[0]?.visitors),
    todayVisits: daily[daily.length - 1]?.visits ?? 0,
    daily,
    sources: sourceRows.map(toRow),
    countries: countryRows.map(toRow),
    cities: cityRows.map((row) => {
      const province = regionName(row.country as string | null, row.region as string | null)
      const city = String(row.city)
      return {
        label: province && province !== city ? `${city}, ${province}` : city,
        visits: num(row.visits),
        visitors: num(row.visitors),
      }
    }),
    devices: deviceRows.map(toRow),
  }
}
