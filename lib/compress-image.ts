const MAX_SIDE = 1600
const WEBP_QUALITY = 0.82

// Achica y convierte a WEBP en el navegador antes de subir a Blob. Las fotos
// de celular pesan varios MB; con esto quedan en ~100-300KB, lo que baja el
// almacenamiento, la transferencia y el costo de optimizarlas después.
export async function compressImage(file: File): Promise<File> {
  // Los GIF pueden estar animados y el canvas los aplanaría.
  if (file.type === "image/gif") return file

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", WEBP_QUALITY),
    )
    if (!blob || blob.size >= file.size) return file

    const name = file.name.replace(/\.[^.]+$/, "") + ".webp"
    return new File([blob], name, { type: "image/webp" })
  } catch {
    return file
  }
}
