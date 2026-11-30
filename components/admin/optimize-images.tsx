"use client"

import { useRef, useState } from "react"
import { upload } from "@vercel/blob/client"
import { CheckCircle2, CircleAlert, Loader2, MinusCircle } from "lucide-react"
import { compressImage } from "@/lib/compress-image"
import { replaceProductImage } from "@/lib/actions/optimize-images"

export type ImageToOptimize = {
  productId: string
  productName: string
  role: string
  url: string
}

type Status =
  | { state: "pending" }
  | { state: "working" }
  | { state: "done"; before: number; after: number }
  | { state: "skipped"; reason: string }
  | { state: "error"; message: string }

// Por debajo de este peso no vale la pena tocar la foto.
const MIN_SIZE_TO_COMPRESS = 200 * 1024
// Si la versión comprimida no ahorra al menos un 15 %, se deja la original.
const MIN_SAVING_RATIO = 0.85

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

function fileNameFromUrl(url: string) {
  const last = new URL(url).pathname.split("/").pop() ?? "foto.jpg"
  return decodeURIComponent(last)
}

export function OptimizeImages({ images }: { images: ImageToOptimize[] }) {
  const [statuses, setStatuses] = useState<Record<string, Status>>({})
  const [running, setRunning] = useState(false)
  const [fatalError, setFatalError] = useState<string | null>(null)
  const stopRequested = useRef(false)

  const statusOf = (url: string): Status => statuses[url] ?? { state: "pending" }
  const setStatus = (url: string, status: Status) =>
    setStatuses((current) => ({ ...current, [url]: status }))

  const savedBytes = Object.values(statuses).reduce(
    (total, status) => (status.state === "done" ? total + (status.before - status.after) : total),
    0,
  )
  const processed = images.filter((image) => statusOf(image.url).state !== "pending").length

  async function optimizeOne(image: ImageToOptimize) {
    setStatus(image.url, { state: "working" })
    try {
      const response = await fetch(image.url, { cache: "no-store" })
      if (!response.ok) throw new Error(`No se pudo descargar la foto (${response.status}).`)
      const blob = await response.blob()

      if (blob.size < MIN_SIZE_TO_COMPRESS) {
        setStatus(image.url, { state: "skipped", reason: `Ya es liviana (${formatSize(blob.size)})` })
        return
      }

      const original = new File([blob], fileNameFromUrl(image.url), { type: blob.type })
      const compressed = await compressImage(original)
      if (compressed === original || compressed.size > original.size * MIN_SAVING_RATIO) {
        setStatus(image.url, { state: "skipped", reason: "No se puede achicar más" })
        return
      }

      const uploaded = await upload(`productos/optimizadas/${Date.now()}-${compressed.name}`, compressed, {
        access: "public",
        handleUploadUrl: "/api/products/upload",
      })

      await replaceProductImage({ productId: image.productId, oldUrl: image.url, newUrl: uploaded.url })
      setStatus(image.url, { state: "done", before: original.size, after: compressed.size })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error desconocido."
      setStatus(image.url, { state: "error", message })
      // Si Blob está suspendido o sin permisos, todas las demás fallarían igual.
      if (/suspended|forbidden|unauthorized|token/i.test(message)) {
        setFatalError(message)
        stopRequested.current = true
      }
    }
  }

  async function run() {
    setRunning(true)
    setFatalError(null)
    stopRequested.current = false

    // Una por vez: cuida la memoria del navegador con fotos grandes.
    for (const image of images) {
      if (stopRequested.current) break
      const current = statusOf(image.url)
      if (current.state === "done" || current.state === "skipped") continue
      await optimizeOne(image)
    }

    setRunning(false)
  }

  if (images.length === 0) {
    return (
      <p className="rounded-md border border-border bg-card p-4 text-sm text-muted-foreground">
        No hay fotos pendientes: todas las fotos ya están comprimidas.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-4">
        <div className="text-sm">
          <p className="font-medium">
            {processed} de {images.length} fotos revisadas
          </p>
          <p className="text-muted-foreground">Espacio liberado: {formatSize(savedBytes)}</p>
        </div>
        <div className="flex gap-2">
          {running ? (
            <button
              type="button"
              onClick={() => {
                stopRequested.current = true
              }}
              className="rounded-md border border-border px-4 py-2 text-sm font-medium"
            >
              Detener
            </button>
          ) : (
            <button
              type="button"
              onClick={run}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              {processed > 0 ? "Seguir comprimiendo" : "Comprimir todas"}
            </button>
          )}
        </div>
      </div>

      {fatalError ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          Se detuvo el proceso: {fatalError}
        </p>
      ) : null}

      <ul className="divide-y divide-border rounded-md border border-border bg-card">
        {images.map((image) => {
          const status = statusOf(image.url)
          return (
            <li key={image.url} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{image.productName}</p>
                <p className="text-muted-foreground">{image.role}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-right">
                {status.state === "pending" ? <span className="text-muted-foreground">Pendiente</span> : null}
                {status.state === "working" ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Comprimiendo...</span>
                  </>
                ) : null}
                {status.state === "done" ? (
                  <>
                    <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                    <span>
                      {formatSize(status.before)} a {formatSize(status.after)}
                    </span>
                  </>
                ) : null}
                {status.state === "skipped" ? (
                  <>
                    <MinusCircle className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span className="text-muted-foreground">{status.reason}</span>
                  </>
                ) : null}
                {status.state === "error" ? (
                  <>
                    <CircleAlert className="size-4 text-destructive" aria-hidden="true" />
                    <span className="max-w-64 truncate text-destructive" title={status.message}>
                      {status.message}
                    </span>
                  </>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
