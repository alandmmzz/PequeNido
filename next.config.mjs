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
