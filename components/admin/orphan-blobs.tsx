"use client"

import { useState, useTransition } from "react"
import { Loader2, Trash2 } from "lucide-react"
import {
  deleteOrphanBlobs,
  scanOrphanBlobs,
  type OrphanScan,
} from "@/lib/actions/blob-cleanup"

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

export function OrphanBlobs() {
  const [scan, setScan] = useState<OrphanScan | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function runScan() {
    setError(null)
    setMessage(null)
    startTransition(async () => {
      try {
        setScan(await scanOrphanBlobs())
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  function runDelete() {
    if (!scan || scan.orphans.length === 0) return
    const ok = window.confirm(
      `Se van a borrar ${scan.orphans.length} archivos (${formatSize(scan.orphanBytes)}) que no usa ningún producto ni pedido. No se puede deshacer. ¿Seguir?`,
    )
    if (!ok) return
    setError(null)
    startTransition(async () => {
      try {
        const result = await deleteOrphanBlobs(scan.orphans.map((blob) => blob.url))
        setMessage(`Se borraron ${result.deleted} archivos.`)
        setScan(await scanOrphanBlobs())
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }

  return (
    <section className="mt-10 rounded-lg border p-4">
      <h2 className="mb-1 text-lg font-semibold">Archivos sin usar en el Blob</h2>
      <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
        Busca fotos que quedaron en el almacenamiento pero que ya no usa ningún producto ni pedido
        (por ejemplo, originales que no se borraron al comprimir). Primero ves cuánto ocupan y
        después decidís si borrarlas.
      </p>

      <button
        type="button"
        onClick={runScan}
        disabled={isPending}
        className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {isPending && !scan ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {scan ? "Volver a escanear" : "Escanear almacenamiento"}
      </button>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="mt-3 text-sm text-primary">
          {message}
        </p>
      ) : null}

      {scan ? (
        <div className="mt-5 space-y-5">
          <p className="text-sm">
            En total hay <strong>{scan.totalFiles}</strong> archivos que ocupan{" "}
            <strong>{formatSize(scan.totalBytes)}</strong>.
          </p>

          <ul className="divide-y rounded-md border text-sm">
            {scan.folders.map((folder) => (
              <li key={folder.folder} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="truncate font-mono text-xs">{folder.folder}/</span>
                <span className="shrink-0 text-muted-foreground">
                  {folder.files} archivos · {formatSize(folder.bytes)}
                </span>
              </li>
            ))}
          </ul>

          {scan.orphans.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay archivos sin usar. Todo lo que está guardado lo usa algún producto o pedido.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm">
                <strong>{scan.orphans.length}</strong> archivos sin usar, que ocupan{" "}
                <strong>{formatSize(scan.orphanBytes)}</strong>.
              </p>
              <ul className="max-h-60 divide-y overflow-auto rounded-md border text-xs">
                {scan.orphans.map((blob) => (
                  <li key={blob.url} className="flex items-center justify-between gap-3 px-3 py-1.5">
                    <span className="truncate font-mono">{blob.pathname}</span>
                    <span className="shrink-0 text-muted-foreground">{formatSize(blob.size)}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={runDelete}
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Trash2 className="size-4" aria-hidden />
                )}
                Borrar archivos sin usar
              </button>
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
