"use server"

import { revalidatePath, updateTag } from "next/cache"
import { eq } from "drizzle-orm"
import { del } from "@vercel/blob"
import { CATALOG_TAG } from "@/lib/catalog"
import { db } from "@/lib/db"
import { orderItems, products } from "@/lib/db/schema"
import { requireAdmin } from "@/lib/require-admin"

const BLOB_HOST = "blob.vercel-storage.com"

/**
 * Cambia la foto vieja de un producto por la versión comprimida que el
 * navegador ya subió a Blob. Solo después de guardar la URL nueva en la base
 * se borra el archivo viejo, así una falla a mitad de camino nunca deja un
 * producto sin foto.
 */
export async function replaceProductImage({
  productId,
  oldUrl,
  newUrl,
}: {
  productId: string
  oldUrl: string
  newUrl: string
}) {
  await requireAdmin()

  if (!newUrl.includes(BLOB_HOST) || !oldUrl.includes(BLOB_HOST)) {
    throw new Error("Las URLs tienen que ser de Vercel Blob.")
  }

  const [product] = await db.select().from(products).where(eq(products.id, productId))
  if (!product) throw new Error("No se encontró el producto.")

  const isMain = product.image === oldUrl
  const inGallery = (product.additionalImages ?? []).includes(oldUrl)
  if (!isMain && !inGallery) {
    // La foto cambió mientras tanto (alguien editó el producto): no tocamos nada.
    throw new Error("La foto del producto ya cambió. Recargá la página.")
  }

  await db
    .update(products)
    .set({
      image: isMain ? newUrl : product.image,
      additionalImages: product.additionalImages
        ? product.additionalImages.map((url) => (url === oldUrl ? newUrl : url))
        : product.additionalImages,
      updatedAt: new Date(),
    })
    .where(eq(products.id, productId))

  // Los pedidos guardan la URL de la foto "congelada": la actualizamos para
  // que el historial no quede apuntando a un archivo que ya no existe.
  await db.update(orderItems).set({ image: newUrl }).where(eq(orderItems.image, oldUrl))

  await del(oldUrl).catch((error) => {
    console.error("[optimize-images] No se pudo borrar el archivo viejo:", (error as Error).message)
  })

  updateTag(CATALOG_TAG)
  revalidatePath("/admin")
  revalidatePath("/", "layout")
}
