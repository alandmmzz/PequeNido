"use server"

import { cookies } from "next/headers"
import { del, list } from "@vercel/blob"
import { db } from "@/lib/db"
import { orderItems, products } from "@/lib/db/schema"
import { isAdminEmail, SESSION_COOKIE, verifyToken } from "@/lib/auth"

const BLOB_HOST = "blob.vercel-storage.com"
const PREFIX = "productos/"
// Un archivo recién subido puede no estar guardado todavía en ningún producto
// (el formulario sigue abierto), así que no se toca durante la primera hora.
const GRACE_MS = 60 * 60 * 1000

export type OrphanBlob = { url: string; pathname: string; size: number }
export type FolderSummary = { folder: string; files: number; bytes: number }
export type OrphanScan = {
  totalFiles: number
  totalBytes: number
  folders: FolderSummary[]
  orphans: OrphanBlob[]
  orphanBytes: number
}

async function requireAdmin() {
  const cookieStore = await cookies()
  const email = await verifyToken(cookieStore.get(SESSION_COOKIE)?.value)
  if (!email || !isAdminEmail(email)) throw new Error("No autorizado")
}

function keyOf(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname)
  } catch {
    return url
  }
}

async function referencedKeys() {
  const [productRows, itemRows] = await Promise.all([
    db.select({ image: products.image, additional: products.additionalImages }).from(products),
    db.select({ image: orderItems.image }).from(orderItems),
  ])
  const keys = new Set<string>()
  for (const row of productRows) {
    if (row.image) keys.add(keyOf(row.image))
    for (const url of row.additional ?? []) keys.add(keyOf(url))
  }
  for (const row of itemRows) {
    if (row.image) keys.add(keyOf(row.image))
  }
  return keys
}

async function listAllBlobs() {
  const blobs: Awaited<ReturnType<typeof list>>["blobs"] = []
  let cursor: string | undefined
  do {
    const page = await list({ prefix: PREFIX, limit: 1000, cursor })
    blobs.push(...page.blobs)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return blobs
}

export async function scanOrphanBlobs(): Promise<OrphanScan> {
  await requireAdmin()

  const [blobs, referenced] = await Promise.all([listAllBlobs(), referencedKeys()])
  const now = Date.now()

  const folders = new Map<string, FolderSummary>()
  const orphans: OrphanBlob[] = []

  for (const blob of blobs) {
    const folder = blob.pathname.split("/").slice(0, -1).join("/") || PREFIX
    const summary = folders.get(folder) ?? { folder, files: 0, bytes: 0 }
    summary.files += 1
    summary.bytes += blob.size
    folders.set(folder, summary)

    const isReferenced = referenced.has(keyOf(blob.url))
    const isOldEnough = now - new Date(blob.uploadedAt).getTime() > GRACE_MS
    if (!isReferenced && isOldEnough) {
      orphans.push({ url: blob.url, pathname: blob.pathname, size: blob.size })
    }
  }

  orphans.sort((a, b) => b.size - a.size)

  return {
    totalFiles: blobs.length,
    totalBytes: blobs.reduce((sum, blob) => sum + blob.size, 0),
    folders: [...folders.values()].sort((a, b) => b.bytes - a.bytes),
    orphans,
    orphanBytes: orphans.reduce((sum, blob) => sum + blob.size, 0),
  }
}

/**
 * Borra solo archivos que siguen sin estar usados en el momento de borrar:
 * se vuelve a comparar contra la base, así que una lista vieja en pantalla
 * nunca puede eliminar una foto que ya se asignó a un producto.
 */
export async function deleteOrphanBlobs(urls: string[]) {
  await requireAdmin()

  const referenced = await referencedKeys()
  const safe = urls.filter(
    (url) => url.includes(BLOB_HOST) && keyOf(url).slice(1).startsWith(PREFIX) && !referenced.has(keyOf(url)),
  )

  let deleted = 0
  for (let i = 0; i < safe.length; i += 100) {
    const batch = safe.slice(i, i + 100)
    await del(batch)
    deleted += batch.length
  }

  return { deleted, skipped: urls.length - safe.length }
}
