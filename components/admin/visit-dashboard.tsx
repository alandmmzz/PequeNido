import Link from "next/link"
import { cn } from "@/lib/utils"
import type { StatRow, VisitStats } from "@/lib/visit-stats"

const RANGES = [
  { days: 7, label: "7 días" },
  { days: 30, label: "30 días" },
  { days: 90, label: "90 días" },
]

const countryNames = new Intl.DisplayNames(["es"], { type: "region" })

function countryLabel(code: string) {
  if (code === "??") return "Sin datos"
  try {
    return countryNames.of(code) ?? code
  } catch {
    return code
  }
}

function formatDay(date: string) {
  const [, month, day] = date.split("-")
  return `${day}/${month}`
}

function StatCard({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-3xl font-semibold text-foreground">{value.toLocaleString("es-AR")}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

function RankedList({ title, rows, format }: { title: string; rows: StatRow[]; format?: (label: string) => string }) {
  const max = Math.max(1, ...rows.map((row) => row.visits))
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Sin datos todavía.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-foreground">{format ? format(row.label) : row.label}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {row.visits.toLocaleString("es-AR")}
                  <span className="sr-only"> visitas</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(row.visits / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function VisitDashboard({ stats }: { stats: VisitStats }) {
  const maxDaily = Math.max(1, ...stats.daily.map((day) => day.visits))
  const first = stats.daily[0]?.date
  const last = stats.daily[stats.daily.length - 1]?.date

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex gap-2" aria-label="Período">
        {RANGES.map((range) => (
          <Link
            key={range.days}
            href={`/admin/visitas?dias=${range.days}`}
            aria-current={stats.days === range.days ? "page" : undefined}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              stats.days === range.days
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {range.label}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Visitantes únicos" value={stats.uniqueVisitors} hint="Personas distintas" />
        <StatCard label="Visitas" value={stats.totalVisits} hint="Una por cada vez que entran" />
        <StatCard label="Visitas de hoy" value={stats.todayVisits} />
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold text-foreground">Visitas por día</h2>
        {stats.totalVisits === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Todavía no hay visitas registradas en este período. Se empiezan a contar desde que se publica esta versión.
          </p>
        ) : (
          <>
            <div className="mt-4 flex h-40 items-end gap-0.5" role="img" aria-label={`Visitas por día, de ${first} a ${last}`}>
              {stats.daily.map((day) => (
                <div
                  key={day.date}
                  title={`${formatDay(day.date)}: ${day.visits} visitas, ${day.visitors} visitantes`}
                  className="flex-1 rounded-t-sm bg-primary/80 transition-colors hover:bg-primary"
                  style={{ height: `${Math.max(day.visits > 0 ? 4 : 1, (day.visits / maxDaily) * 100)}%` }}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>{first ? formatDay(first) : ""}</span>
              <span>{last ? formatDay(last) : ""}</span>
            </div>
          </>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <RankedList title="De dónde vienen" rows={stats.sources} />
        <RankedList title="Países" rows={stats.countries} format={countryLabel} />
        <RankedList title="Ciudades" rows={stats.cities} />
        <RankedList title="Dispositivo" rows={stats.devices} />
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Las visitas se cuentan una vez por sesión, sin guardar la IP. No se incluyen tus propias visitas con la sesión
        de admin iniciada ni los robots.
      </p>
    </div>
  )
}
