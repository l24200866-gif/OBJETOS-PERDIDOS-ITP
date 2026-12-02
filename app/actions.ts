'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'
import { ensureDatabase } from '@/lib/db/setup'
import type { AppUser } from '@/lib/app-types'

type ActionResult = { ok: true; folio?: string; message?: string } | { ok: false; error: string }

const MAX_IMAGE_LENGTH = 1_500_000

export async function getCurrentUser(): Promise<AppUser | null> {
  await ensureDatabase()
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null
  const { rows } = await pool.query('SELECT "id", "name", "email", "username", "program", "role" FROM "user" WHERE "id" = $1', [session.user.id])
  if (!rows[0]) return null
  return { ...rows[0], username: rows[0].username ?? '', role: rows[0].role === 'admin' ? 'admin' : 'student' }
}

async function requireUser() {
  const user = await getCurrentUser()
  if (!user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  return user
}

async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== 'admin') throw new Error('Solo el administrador puede realizar esta acción.')
  return user
}

async function notify(userId: string, title: string, message: string) {
  await pool.query('INSERT INTO "notifications" ("userId", "title", "message") VALUES ($1, $2, $3)', [userId, title, message])
}

async function nextFolio(prefix: 'OBJ' | 'SOL') {
  const sequence = prefix === 'OBJ' ? 'obj_folio_seq' : 'sol_folio_seq'
  const { rows } = await pool.query(`SELECT nextval('${sequence}')::int AS value`)
  return `${prefix}-${new Date().getFullYear()}-${String(rows[0].value).padStart(4, '0')}`
}

function guessKind(name: string) {
  const text = name.toLowerCase()
  if (/credencial|identificaci|ine\b|tarjeta/.test(text)) return 'credential'
  if (/usb|memoria|pendrive/.test(text)) return 'usb'
  if (/calculadora/.test(text)) return 'calculator'
  if (/mochila|bolsa|maleta/.test(text)) return 'backpack'
  if (/aud[ií]fono|auricular|airpods/.test(text)) return 'headphones'
  if (/llave/.test(text)) return 'keys'
  return 'other'
}

const imageForKind: Record<string, string | null> = {
  credential: '/objetos/credencial.svg',
  usb: '/objetos/usb.svg',
  calculator: '/objetos/calculadora.svg',
  backpack: '/objetos/mochila.svg',
  headphones: '/objetos/audifonos.svg',
  keys: '/objetos/llaves.svg',
  other: null,
}

function failure(error: unknown): ActionResult {
  return { ok: false, error: error instanceof Error ? error.message : 'Ocurrió un error. Inténtalo de nuevo.' }
}

// ---------- Estudiante ----------

export async function createReport(input: {
  type: 'lost' | 'found'
  name: string
  category: string
  date: string
  description: string
  location: string
  image?: string | null
}): Promise<ActionResult> {
  try {
    const user = await requireUser()
    const name = input.name?.trim()
    const description = input.description?.trim()
    if (!name || !input.category || !input.date || !input.location || !description || description.length < 10) {
      return { ok: false, error: 'Completa los campos obligatorios y agrega una descripción más detallada.' }
    }
    if (!['lost', 'found'].includes(input.type)) return { ok: false, error: 'Tipo de reporte no válido.' }
    if (new Date(input.date) > new Date()) return { ok: false, error: 'La fecha no puede ser posterior a hoy.' }
    const image = input.image && input.image.startsWith('data:image/') && input.image.length < MAX_IMAGE_LENGTH ? input.image : null

    const folio = await nextFolio('OBJ')
    await pool.query(
      `INSERT INTO "reports" ("folio", "userId", "type", "name", "category", "date", "description", "location", "image")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [folio, user.id, input.type, name, input.category, input.date, description, input.location, image],
    )
    await notify(user.id, 'Reporte recibido', `Tu reporte ${folio} (${name}) está en revisión.`)
    revalidatePath('/')
    return { ok: true, folio }
  } catch (error) {
    return failure(error)
  }
}

export async function createClaim(itemId: number, details: string): Promise<ActionResult> {
  try {
    const user = await requireUser()
    const text = details?.trim()
    if (!text || text.length < 12) return { ok: false, error: 'Describe al menos un rasgo que no aparece en la publicación.' }

    const { rows } = await pool.query('SELECT "id", "name", "status" FROM "items" WHERE "id" = $1', [itemId])
    const item = rows[0]
    if (!item) return { ok: false, error: 'El objeto ya no existe.' }
    if (item.status !== 'available') return { ok: false, error: 'Este objeto ya tiene una solicitud en proceso o fue entregado.' }

    const folio = await nextFolio('SOL')
    await pool.query('INSERT INTO "claims" ("folio", "itemId", "userId", "details") VALUES ($1, $2, $3, $4)', [folio, itemId, user.id, text])
    await pool.query(`UPDATE "items" SET "status" = 'in_claim', "updatedAt" = now() WHERE "id" = $1`, [itemId])
    await notify(user.id, 'Solicitud enviada', `Tu solicitud ${folio} para "${item.name}" está en revisión.`)
    revalidatePath('/')
    return { ok: true, folio }
  } catch (error) {
    return failure(error)
  }
}

export async function markNotificationsRead(): Promise<ActionResult> {
  try {
    const user = await requireUser()
    await pool.query('UPDATE "notifications" SET "read" = true WHERE "userId" = $1 AND "read" = false', [user.id])
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return failure(error)
  }
}

// ---------- Administrador ----------

export async function reviewReport(reportId: number, decision: 'approve' | 'reject', comment: string): Promise<ActionResult> {
  try {
    await requireAdmin()
    const note = comment?.trim() || null
    if (decision === 'reject' && !note) return { ok: false, error: 'Escribe el motivo antes de rechazar el reporte.' }

    const { rows } = await pool.query('SELECT * FROM "reports" WHERE "id" = $1', [reportId])
    const report = rows[0]
    if (!report) return { ok: false, error: 'El reporte ya no existe.' }
    if (report.status !== 'review') return { ok: false, error: 'Este reporte ya fue revisado.' }

    if (decision === 'reject') {
      await pool.query(`UPDATE "reports" SET "status" = 'rejected', "adminComment" = $2 WHERE "id" = $1`, [reportId, note])
      await notify(report.userId, 'Reporte rechazado', `Tu reporte ${report.folio} fue rechazado. Motivo: ${note}`)
      revalidatePath('/')
      return { ok: true, message: `El reporte ${report.folio} fue rechazado y se notificó al estudiante.` }
    }

    await pool.query(`UPDATE "reports" SET "status" = 'published', "adminComment" = $2 WHERE "id" = $1`, [reportId, note])
    if (report.type === 'found') {
      const kind = guessKind(report.name)
      const colors = ['sage', 'blue', 'gold', 'rose', 'violet', 'mint']
      await pool.query(
        `INSERT INTO "items" ("folio", "name", "category", "location", "description", "kind", "color", "image", "status", "reportId", "foundAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'available', $9, now()) ON CONFLICT ("folio") DO NOTHING`,
        [report.folio, report.name, report.category, report.location, report.description, kind, colors[report.id % colors.length], report.image || imageForKind[kind], report.id],
      )
    }
    await notify(
      report.userId,
      'Reporte publicado',
      report.type === 'found'
        ? `Tu reporte ${report.folio} fue aprobado y ya aparece en el catálogo. ¡Gracias por ayudar!`
        : `Tu reporte ${report.folio} fue aprobado. Te avisaremos si alguien entrega un objeto similar.`,
    )
    revalidatePath('/')
    return { ok: true, message: `El reporte ${report.folio} se aprobó${report.type === 'found' ? ' y ya está en el catálogo' : ''}.` }
  } catch (error) {
    return failure(error)
  }
}

export async function reviewClaim(claimId: number, decision: 'approve' | 'reject' | 'deliver', comment: string): Promise<ActionResult> {
  try {
    await requireAdmin()
    const note = comment?.trim() || null
    const { rows } = await pool.query('SELECT c.*, i."name" AS "item" FROM "claims" c JOIN "items" i ON i."id" = c."itemId" WHERE c."id" = $1', [claimId])
    const claim = rows[0]
    if (!claim) return { ok: false, error: 'La solicitud ya no existe.' }

    if (decision === 'reject') {
      if (!note) return { ok: false, error: 'Escribe el motivo antes de rechazar la solicitud.' }
      await pool.query(`UPDATE "claims" SET "status" = 'rejected', "adminComment" = $2, "updatedAt" = now() WHERE "id" = $1`, [claimId, note])
      await pool.query(`UPDATE "items" SET "status" = 'available', "updatedAt" = now() WHERE "id" = $1`, [claim.itemId])
      await notify(claim.userId, 'Solicitud rechazada', `Tu solicitud ${claim.folio} para "${claim.item}" fue rechazada. Motivo: ${note}`)
      revalidatePath('/')
      return { ok: true, message: `La solicitud ${claim.folio} fue rechazada y el objeto volvió al catálogo.` }
    }

    if (decision === 'approve') {
      await pool.query(`UPDATE "claims" SET "status" = 'approved', "adminComment" = $2, "updatedAt" = now() WHERE "id" = $1`, [claimId, note])
      await notify(claim.userId, 'Solicitud aprobada', `Tu solicitud ${claim.folio} fue aprobada. Pasa por "${claim.item}" al Departamento de Sistemas con tu credencial.${note ? ` Nota: ${note}` : ''}`)
      revalidatePath('/')
      return { ok: true, message: `La solicitud ${claim.folio} fue aprobada. El estudiante ya puede recoger el objeto.` }
    }

    await pool.query(`UPDATE "claims" SET "status" = 'delivered', "adminComment" = COALESCE($2, "adminComment"), "updatedAt" = now() WHERE "id" = $1`, [claimId, note])
    await pool.query(`UPDATE "items" SET "status" = 'returned', "updatedAt" = now() WHERE "id" = $1`, [claim.itemId])
    await notify(claim.userId, 'Objeto entregado', `"${claim.item}" quedó registrado como entregado. ¡Qué bueno que volvió contigo!`)
    revalidatePath('/')
    return { ok: true, message: `"${claim.item}" se marcó como entregado.` }
  } catch (error) {
    return failure(error)
  }
}

export async function setUserRole(userId: string, role: 'student' | 'admin'): Promise<ActionResult> {
  try {
    const admin = await requireAdmin()
    if (userId === admin.id) return { ok: false, error: 'No puedes cambiar tu propio rol.' }
    if (!['student', 'admin'].includes(role)) return { ok: false, error: 'Rol no válido.' }
    await pool.query('UPDATE "user" SET "role" = $2, "updatedAt" = now() WHERE "id" = $1', [userId, role])
    revalidatePath('/')
    return { ok: true, message: 'El rol se actualizó correctamente.' }
  } catch (error) {
    return failure(error)
  }
}

export async function addCategory(name: string): Promise<ActionResult> {
  try {
    await requireAdmin()
    const value = name?.trim()
    if (!value) return { ok: false, error: 'Escribe el nombre de la categoría.' }
    const result = await pool.query('INSERT INTO "categories" ("name") VALUES ($1) ON CONFLICT ("name") DO NOTHING', [value])
    if (!result.rowCount) return { ok: false, error: 'Esa categoría ya existe.' }
    revalidatePath('/')
    return { ok: true, message: `Se agregó la categoría "${value}".` }
  } catch (error) {
    return failure(error)
  }
}

export async function deleteCategory(id: number): Promise<ActionResult> {
  try {
    await requireAdmin()
    await pool.query('DELETE FROM "categories" WHERE "id" = $1', [id])
    revalidatePath('/')
    return { ok: true, message: 'La categoría se eliminó.' }
  } catch (error) {
    return failure(error)
  }
}
