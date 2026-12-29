import { cookies } from "next/headers"
import { isAdminEmail, SESSION_COOKIE, verifyToken } from "@/lib/auth"

/**
 * Corta la ejecución si quien llama no tiene una sesión de admin válida.
 *
 * Toda función exportada desde un archivo "use server" se puede llamar desde
 * afuera con un POST a cualquier página, así que el middleware de /admin no
 * alcanza: cada acción del panel tiene que chequear la sesión por su cuenta.
 */
export async function requireAdmin() {
  const cookieStore = await cookies()
  const email = await verifyToken(cookieStore.get(SESSION_COOKIE)?.value)
  if (!email || !isAdminEmail(email)) throw new Error("No autorizado")
}
