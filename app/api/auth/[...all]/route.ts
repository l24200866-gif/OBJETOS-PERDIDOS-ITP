import { auth } from '@/lib/auth'
import { ensureDatabase } from '@/lib/db/setup'
import { toNextJsHandler } from 'better-auth/next-js'

const handler = toNextJsHandler(auth)

// Antes de atender el inicio de sesión o el registro, se asegura de que existan las tablas
export async function GET(request: Request) {
  await ensureDatabase()
  return handler.GET(request)
}

export async function POST(request: Request) {
  await ensureDatabase()
  return handler.POST(request)
}
