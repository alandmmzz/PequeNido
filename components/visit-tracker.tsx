"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

const SESSION_KEY = "pn_visit"
const VISITOR_KEY = "pn_vid"

/**
 * Avisa una sola vez por sesión de navegación (no por cada página) para que
 * el conteo casi no consuma base de datos.
 */
export function VisitTracker() {
  const pathname = usePathname()

  useEffect(() => {
    if (pathname.startsWith("/admin")) return

    try {
      if (sessionStorage.getItem(SESSION_KEY)) return
      sessionStorage.setItem(SESSION_KEY, "1")

      let visitorId = localStorage.getItem(VISITOR_KEY)
      if (!visitorId) {
        visitorId = crypto.randomUUID()
        localStorage.setItem(VISITOR_KEY, visitorId)
      }

      const payload = JSON.stringify({
        visitorId,
        path: pathname,
        referrer: document.referrer,
        utm: new URLSearchParams(window.location.search).get("utm_source"),
      })
      navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }))
    } catch {
      // Si el navegador bloquea el almacenamiento, simplemente no se cuenta.
    }
  }, [pathname])

  return null
}
