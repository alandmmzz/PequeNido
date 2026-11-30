/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    // El optimizador de Vercel (/_next/image) está devolviendo 402
    // (OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED) por haber superado la cuota
    // del plan. Sirviendo las imágenes directo desde Blob se ven igual.
    unoptimized: true,
    // Si se vuelve a activar el optimizador (quitando `unoptimized`), cada
    // combinación única de imagen + ancho + formato + calidad cuenta como una
    // transformación (el plan gratis incluye 5K/mes). Estos valores limitan
    // cuántas se generan.
    formats: ["image/webp"],
    deviceSizes: [640, 1080, 1920],
    imageSizes: [96, 256, 480],
    qualities: [75],
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  experimental: {
    // Por defecto los Server Actions solo aceptan hasta 1MB de body.
    // El form de admin manda varias imágenes + un video en el mismo envío,
    // así que necesitamos más margen.
    serverActions: {
      bodySizeLimit: "15mb",
    },
  },
}

export default nextConfig
