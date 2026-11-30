const MAX_DIMENSION = 1200
const WEBP_QUALITY = 0.82

function toWebpName(name: string) {
  return name.replace(/\.[^./\\]+$/, "") + ".webp"
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * Achica una foto antes de subirla: máximo 1200px de lado mayor y formato WebP.
 * Una foto de celular de varios MB queda en unos 100 KB, así el espacio de
 * Blob rinde mucho más. Si algo falla (o el resultado pesa más que el
 * original) devuelve el archivo original sin tocar, para no bloquear la subida.
 */
export async function compressImage(file: File): Promise<File> {
  // Los GIF pueden estar animados y el canvas los aplanaría a un solo cuadro.
  if (file.type === "image/gif") return file

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")
    if (!context) {
      bitmap.close()
      return file
    }
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY)
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file

    return new File([blob], toWebpName(file.name), { type: "image/webp", lastModified: Date.now() })
  } catch {
    return file
  }
}
