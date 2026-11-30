"use client"

import { useTransition } from "react"
import { setProductHidden } from "@/lib/actions/products"

export function HideButton({ id, hidden }: { id: string; hidden: boolean }) {
  const [pending, startTransition] = useTransition()

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => setProductHidden(id, !hidden))}
      className="text-sm text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50"
    >
      {pending ? "Guardando..." : hidden ? "Mostrar" : "Ocultar"}
    </button>
  )
}
