import { getProducts } from "@/lib/actions/products"
import { OptimizeImages, type ImageToOptimize } from "@/components/admin/optimize-images"
import { OrphanBlobs } from "@/components/admin/orphan-blobs"

export const dynamic = "force-dynamic"

export default async function OptimizeImagesPage() {
  const items = await getProducts({ includeHidden: true })

  // Las fotos que ya terminan en .webp son las que subió el formulario con la
  // compresión automática (o una pasada anterior de esta página): se saltean.
  const images: ImageToOptimize[] = items.flatMap((product) => {
    const urls = [
      { url: product.image, role: "Principal" },
      ...(product.additionalImages ?? []).map((url) => ({ url, role: "Galería" })),
    ]
    return urls
      .filter(({ url }) => url?.includes("blob.vercel-storage.com") && !/\.webp(\?|$)/i.test(url))
      .map(({ url, role }) => ({ productId: product.id, productName: product.name, role, url }))
  })

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-semibold">Comprimir fotos existentes</h1>
      <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
        Achica las fotos que ya subiste a un máximo de 1200 px en formato WebP y borra la versión
        pesada para liberar espacio. Las fotos nuevas ya se comprimen solas al subirlas.
      </p>
      <OptimizeImages images={images} />
      <OrphanBlobs />
    </div>
  )
}
