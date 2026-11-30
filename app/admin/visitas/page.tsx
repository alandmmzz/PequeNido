import { VisitDashboard } from "@/components/admin/visit-dashboard"
import { getVisitStats } from "@/lib/visit-stats"

export const dynamic = "force-dynamic"

const ALLOWED_RANGES = [7, 30, 90]

export default async function AdminVisitasPage({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string }>
}) {
  const { dias } = await searchParams
  const requested = Number(dias)
  const days = ALLOWED_RANGES.includes(requested) ? requested : 30
  const stats = await getVisitStats(days)

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-7">
        <p className="text-sm font-medium text-primary">Tienda</p>
        <h1 className="mt-1 font-serif text-2xl font-semibold text-foreground sm:text-3xl">Visitas</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Cuánta gente entra a la tienda, desde dónde y por qué canal llegó.
        </p>
      </div>
      <VisitDashboard stats={stats} />
    </main>
  )
}
