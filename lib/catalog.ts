import { cache } from "react"
import { unstable_cache } from "next/cache"
import { asc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { products, type ProductRow } from "@/lib/db/schema"

/**
 * Copia del catálogo público en la caché de datos de Vercel.
 *
 * Mirar la tienda no consulta la base: así Neon puede "dormirse" y gastar
 * menos horas. El panel vence la copia (updateTag) cada vez que cambia un
 * producto. El checkout NO la usa: siempre cobra el precio de la base.
 */
export const CATALOG_TAG = "catalogo"

const loadCatalog = unstable_cache(
  () => db.select().from(products).where(eq(products.hidden, false)).orderBy(asc(products.createdAt)),
  ["catalogo-publico"],
  // Las 24 horas son una red de seguridad por si alguien edita la base a mano.
  { tags: [CATALOG_TAG], revalidate: 24 * 60 * 60 },
)

/** Productos visibles, del más viejo al más nuevo. */
export const getCatalog = cache(async (): Promise<ProductRow[]> => {
  const rows = await loadCatalog()
  // La caché guarda JSON: las fechas vuelven como texto.
  return rows.map((row) => ({ ...row, createdAt: new Date(row.createdAt), updatedAt: new Date(row.updatedAt) }))
})
