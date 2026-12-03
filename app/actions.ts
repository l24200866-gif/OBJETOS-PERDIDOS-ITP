'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'
import { ensureDatabase, publishReportAsItem } from '@/lib/db/setup'
import type { AppUser, ChatDetail } from '@/lib/app-types'
import { campusLocations } from '@/lib/campus'
import { emailConfigured, verifyEmailConnection } from '@/lib/email'

type ActionResult = { ok: true; folio?: string; message?: string } | { ok: false; error: string }

const MAX_IMAGE_LENGTH = 1_500_000

export async function getCurrentUser(): Promise<AppUser | null> {
  await ensureDatabase()
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null
  const { rows } = await pool.query('SELECT "id", "name", "email", "username", "program", "role", "status", "accountType", "termsAcceptedAt" FROM "user" WHERE "id" = $1', [session.user.id])
  const row = rows[0]
  if (!row || (row.status !== 'active' && row.status !== 'pending')) return null
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    username: row.username ?? '',
    program: row.program,
    role: row.role === 'admin' ? 'admin' : 'student',
    accountType: row.accountType === 'staff' ? 'staff' : 'student',
    status: row.status,
    termsAccepted: row.role === 'admin' || Boolean(row.termsAcceptedAt),
  }
}

// Las cuentas pendientes solo pueden subir su documento y aceptar los términos
async function requireUser(options: { allowPending?: boolean } = {}) {
  const user = await getCurrentUser()
  if (!user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  if (user.status !== 'active' && !options.allowPending) throw new Error('Tu cuenta todavía está en revisión por la administración.')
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
    // El reporte se publica de inmediato en el catálogo; la administración lo revisa después
    const created = await pool.query(
      `INSERT INTO "reports" ("folio", "userId", "type", "name", "category", "date", "description", "location", "image", "status")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'published') RETURNING *`,
      [folio, user.id, input.type, name, input.category, input.date, description, input.location, image],
    )
    await publishReportAsItem(created.rows[0])
    await notify(user.id, 'Reporte publicado', `Tu reporte ${folio} (${name}) ya aparece en el catálogo. La administración lo revisará y puede darlo de baja si no cumple los términos.`)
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

    const { rows } = await pool.query('SELECT "id", "name", "status", "itemType" FROM "items" WHERE "id" = $1', [itemId])
    const item = rows[0]
    if (!item) return { ok: false, error: 'El objeto ya no existe.' }
    if (item.itemType === 'lost') return { ok: false, error: 'Este objeto está reportado como perdido. Si lo encontraste, avísale al dueño.' }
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

// La administración revisa los reportes ya publicados: los mantiene o los da de baja
export async function reviewPublication(reportId: number, decision: 'keep' | 'remove', comment: string): Promise<ActionResult> {
  try {
    await requireAdmin()
    const note = comment?.trim() || null
    if (decision === 'remove' && !note) return { ok: false, error: 'Escribe el motivo para dar de baja la publicación.' }
    const { rows } = await pool.query(
      `SELECT r.*, i."id" AS "itemId", i."status" AS "itemStatus" FROM "reports" r LEFT JOIN "items" i ON i."reportId" = r."id" WHERE r."id" = $1`,
      [reportId],
    )
    const report = rows[0]
    if (!report) return { ok: false, error: 'El reporte ya no existe.' }

    if (decision === 'keep') {
      await pool.query(`UPDATE "reports" SET "adminComment" = COALESCE($2, "adminComment") WHERE "id" = $1`, [reportId, note])
      if (report.itemId) await pool.query(`UPDATE "items" SET "reviewedAt" = now() WHERE "id" = $1`, [report.itemId])
      if (note) await notify(report.userId, 'Reporte revisado', `La administración revisó tu reporte ${report.folio}: ${note}`)
      revalidatePath('/')
      return { ok: true, message: `La publicación ${report.folio} se mantiene en el catálogo.` }
    }

    await pool.query(`UPDATE "reports" SET "status" = 'rejected', "adminComment" = $2 WHERE "id" = $1`, [reportId, note])
    if (report.itemId) {
      await pool.query(`UPDATE "items" SET "status" = 'archived', "adminNote" = $2, "reviewedAt" = now(), "updatedAt" = now() WHERE "id" = $1`, [report.itemId, note])
      const open = await pool.query(`UPDATE "claims" SET "status" = 'rejected', "adminComment" = $2, "updatedAt" = now() WHERE "itemId" = $1 AND "status" IN ('review', 'approved') RETURNING "userId", "folio"`, [report.itemId, `Publicación dada de baja: ${note}`])
      for (const claim of open.rows) await notify(claim.userId, 'Solicitud cerrada', `Tu solicitud ${claim.folio} se cerró porque la publicación de "${report.name}" fue dada de baja.`)
      await pool.query(`UPDATE "conversations" SET "status" = 'closed' WHERE "itemId" = $1`, [report.itemId])
    }
    await notify(report.userId, 'Publicación dada de baja', `Tu reporte ${report.folio} (${report.name}) se retiró del catálogo. Motivo: ${note}`)
    revalidatePath('/')
    return { ok: true, message: `La publicación ${report.folio} se dio de baja y se avisó al estudiante.` }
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
      const finderId = await openDeliveryConversation(claim, note)
      await notify(claim.userId, 'Solicitud aprobada', `Tu solicitud ${claim.folio} fue aprobada. En "Mensajes" ya tienes un chat para acordar la entrega de "${claim.item}"${finderId ? ' con quien lo encontró' : ' con la administración'}.${note ? ` Nota: ${note}` : ''}`)
      if (finderId) await notify(finderId, 'Entrega por coordinar', `El dueño de "${claim.item}" fue verificado. En "Mensajes" pueden acordar cuándo y dónde entregarlo.`)
      revalidatePath('/')
      return { ok: true, message: `La solicitud ${claim.folio} fue aprobada y se abrió un chat de entrega.` }
    }

    await pool.query(`UPDATE "claims" SET "status" = 'delivered', "adminComment" = COALESCE($2, "adminComment"), "updatedAt" = now() WHERE "id" = $1`, [claimId, note])
    await pool.query(`UPDATE "items" SET "status" = 'returned', "updatedAt" = now() WHERE "id" = $1`, [claim.itemId])
    await notify(claim.userId, 'Objeto entregado', `"${claim.item}" quedó registrado como entregado. ¡Qué bueno que volvió contigo!`)
    await closeDeliveryConversation(claimId, 'La administración registró la entrega del objeto. ¡Caso cerrado!')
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

// ---------- Moderación de contenido (administrador) ----------

type EditableFields = {
  name: string
  category: string
  location: string
  description: string
  removeImage?: boolean
}

function cleanFields(input: EditableFields) {
  const name = input.name?.trim()
  const description = input.description?.trim()
  const location = input.location?.trim()
  if (!name || !input.category || !location || !description || description.length < 10) {
    return { error: 'Completa nombre, categoría, lugar y una descripción de al menos 10 caracteres.' } as const
  }
  if (name.length > 80) return { error: 'El nombre es demasiado largo (máximo 80 caracteres).' } as const
  if (!campusLocations.includes(location) && location.length > 80) return { error: 'El lugar es demasiado largo.' } as const
  return { name, category: input.category, location, description, removeImage: Boolean(input.removeImage) } as const
}

export async function updateReport(reportId: number, input: EditableFields & { date: string }): Promise<ActionResult> {
  try {
    await requireAdmin()
    const fields = cleanFields(input)
    if ('error' in fields) return { ok: false, error: fields.error as string }
    if (!input.date || new Date(input.date) > new Date()) return { ok: false, error: 'Revisa la fecha del reporte.' }
    const result = await pool.query(
      `UPDATE "reports" SET "name" = $2, "category" = $3, "location" = $4, "description" = $5, "date" = $6,
       "image" = CASE WHEN $7 THEN NULL ELSE "image" END WHERE "id" = $1`,
      [reportId, fields.name, fields.category, fields.location, fields.description, input.date, fields.removeImage],
    )
    if (!result.rowCount) return { ok: false, error: 'El reporte ya no existe.' }
    // La publicación del catálogo también se corrige
    await pool.query(
      `UPDATE "items" SET "name" = $2, "category" = $3, "location" = $4, "description" = $5,
       "image" = CASE WHEN $6 THEN NULL ELSE "image" END, "updatedAt" = now() WHERE "reportId" = $1`,
      [reportId, fields.name, fields.category, fields.location, fields.description, fields.removeImage],
    )
    revalidatePath('/')
    return { ok: true, message: 'La publicación se corrigió. Ahora decide si se mantiene o se da de baja.' }
  } catch (error) {
    return failure(error)
  }
}

export async function updateItem(itemId: number, input: EditableFields): Promise<ActionResult> {
  try {
    await requireAdmin()
    const fields = cleanFields(input)
    if ('error' in fields) return { ok: false, error: fields.error as string }
    const { rows } = await pool.query('SELECT "kind" FROM "items" WHERE "id" = $1', [itemId])
    if (!rows[0]) return { ok: false, error: 'El objeto ya no existe.' }
    await pool.query(
      `UPDATE "items" SET "name" = $2, "category" = $3, "location" = $4, "description" = $5,
       "image" = CASE WHEN $6 THEN $7 ELSE "image" END, "updatedAt" = now() WHERE "id" = $1`,
      [itemId, fields.name, fields.category, fields.location, fields.description, fields.removeImage, imageForKind[rows[0].kind] ?? null],
    )
    revalidatePath('/')
    return { ok: true, message: 'La publicación se actualizó.' }
  } catch (error) {
    return failure(error)
  }
}

export async function archiveItem(itemId: number, reason: string): Promise<ActionResult> {
  try {
    await requireAdmin()
    const note = reason?.trim()
    if (!note) return { ok: false, error: 'Escribe el motivo para retirar la publicación.' }
    const { rows } = await pool.query('SELECT "id", "name", "status", "itemType" FROM "items" WHERE "id" = $1', [itemId])
    const item = rows[0]
    if (!item) return { ok: false, error: 'El objeto ya no existe.' }
    if (item.itemType === 'lost') return { ok: false, error: 'Este objeto está reportado como perdido. Si lo encontraste, avísale al dueño.' }
    await pool.query(`UPDATE "items" SET "status" = 'archived', "adminNote" = $2, "reviewedAt" = now(), "updatedAt" = now() WHERE "id" = $1`, [itemId, note])
    // Si alguien lo estaba reclamando, se cierra su solicitud y se le avisa
    const open = await pool.query(`UPDATE "claims" SET "status" = 'rejected', "adminComment" = $2, "updatedAt" = now() WHERE "itemId" = $1 AND "status" IN ('review', 'approved') RETURNING "userId", "folio"`, [itemId, `Publicación retirada: ${note}`])
    for (const claim of open.rows) await notify(claim.userId, 'Solicitud cerrada', `Tu solicitud ${claim.folio} se cerró porque la publicación de "${item.name}" fue retirada.`)
    revalidatePath('/')
    return { ok: true, message: `"${item.name}" se retiró del catálogo y pasó a casos archivados.` }
  } catch (error) {
    return failure(error)
  }
}

// ---------- Cuentas de estudiantes (administrador) ----------

export async function approveAccount(userId: string): Promise<ActionResult> {
  try {
    await requireAdmin()
    const result = await pool.query(`UPDATE "user" SET "status" = 'active', "updatedAt" = now() WHERE "id" = $1 AND "status" = 'pending' RETURNING "name"`, [userId])
    if (!result.rowCount) return { ok: false, error: 'La cuenta ya no está pendiente.' }
    await notify(userId, 'Cuenta aprobada', 'El administrador aprobó tu cuenta. ¡Bienvenido al sistema de Objetos Perdidos ITP!')
    await pool.query(`UPDATE "id_documents" SET "status" = 'verified', "reviewedAt" = now() WHERE "userId" = $1 AND "status" = 'uploaded'`, [userId])
    revalidatePath('/')
    return { ok: true, message: `La cuenta de ${result.rows[0].name} fue aprobada. Ya puede iniciar sesión.` }
  } catch (error) {
    return failure(error)
  }
}

export async function deleteAccount(userId: string): Promise<ActionResult> {
  try {
    const admin = await requireAdmin()
    if (userId === admin.id) return { ok: false, error: 'No puedes eliminar tu propia cuenta.' }
    const { rows } = await pool.query('SELECT "name", "role" FROM "user" WHERE "id" = $1', [userId])
    if (!rows[0]) return { ok: false, error: 'La cuenta ya no existe.' }
    if (rows[0].role === 'admin') return { ok: false, error: 'Primero quita el rol de administrador a esta cuenta.' }
    // Los objetos que se publicaron gracias a sus reportes se conservan en el catálogo
    await pool.query('DELETE FROM "user" WHERE "id" = $1', [userId])
    revalidatePath('/')
    return { ok: true, message: `La cuenta de ${rows[0].name} se eliminó.` }
  } catch (error) {
    return failure(error)
  }
}

// ---------- Credencial institucional ----------

const MAX_ID_IMAGE_LENGTH = 2_600_000

export async function uploadIdDocument(image: string): Promise<ActionResult> {
  try {
    const user = await requireUser({ allowPending: true })
    const validType = typeof image === 'string' && (image.startsWith('data:image/') || image.startsWith('data:application/pdf'))
    if (!validType || image.length > MAX_ID_IMAGE_LENGTH) {
      return { ok: false, error: 'Sube una foto clara (JPG o PNG) o un PDF de máximo 1.8 MB.' }
    }
    await pool.query(
      `INSERT INTO "id_documents" ("userId", "image", "status", "uploadedAt") VALUES ($1, $2, 'uploaded', now())
       ON CONFLICT ("userId") DO UPDATE SET "image" = $2, "status" = 'uploaded', "adminNote" = NULL, "uploadedAt" = now(), "reviewedAt" = NULL`,
      [user.id, image],
    )
    revalidatePath('/')
    return { ok: true, message: 'Tu credencial se subió correctamente.' }
  } catch (error) {
    return failure(error)
  }
}

export async function getIdDocumentImage(userId: string): Promise<{ ok: true; image: string } | { ok: false; error: string }> {
  try {
    await requireAdmin()
    const { rows } = await pool.query('SELECT "image" FROM "id_documents" WHERE "userId" = $1', [userId])
    if (!rows[0]) return { ok: false, error: 'Este usuario todavía no sube su credencial.' }
    return { ok: true, image: rows[0].image }
  } catch (error) {
    return failure(error) as { ok: false; error: string }
  }
}

export async function reviewIdDocument(userId: string, decision: 'verified' | 'rejected', note: string): Promise<ActionResult> {
  try {
    await requireAdmin()
    const reason = note?.trim() || null
    if (decision === 'rejected' && !reason) return { ok: false, error: 'Escribe por qué se rechaza la credencial (por ejemplo, la foto no se lee).' }
    const result = await pool.query(
      'UPDATE "id_documents" SET "status" = $2, "adminNote" = $3, "reviewedAt" = now() WHERE "userId" = $1 RETURNING "userId"',
      [userId, decision, reason],
    )
    if (!result.rowCount) return { ok: false, error: 'Este usuario todavía no sube su credencial.' }
    await notify(
      userId,
      decision === 'verified' ? 'Credencial verificada' : 'Credencial rechazada',
      decision === 'verified' ? 'El administrador verificó tu credencial institucional.' : `Tu credencial fue rechazada: ${reason}${reason && /[.!?]$/.test(reason) ? '' : '.'} La próxima vez que entres tendrás que subirla de nuevo.`,
    )
    revalidatePath('/')
    return { ok: true, message: decision === 'verified' ? 'La credencial quedó verificada.' : 'La credencial se rechazó; el estudiante deberá subirla de nuevo.' }
  } catch (error) {
    return failure(error)
  }
}

// ---------- Mensajes ----------

const MAX_MESSAGE_LENGTH = 1000

async function systemMessage(conversationId: number, body: string) {
  await pool.query('INSERT INTO "messages" ("conversationId", "userId", "body") VALUES ($1, NULL, $2)', [conversationId, body])
  await pool.query('UPDATE "conversations" SET "updatedAt" = now() WHERE "id" = $1', [conversationId])
}

// Abre el chat de entrega entre el dueño y quien encontró el objeto (si lo reportó un estudiante)
async function openDeliveryConversation(claim: { id: number; itemId: number; userId: string; item: string }, note: string | null) {
  const { rows } = await pool.query(
    `SELECT r."userId" AS "finderId" FROM "items" i LEFT JOIN "reports" r ON r."id" = i."reportId" WHERE i."id" = $1`,
    [claim.itemId],
  )
  const finderId: string | null = rows[0]?.finderId && rows[0].finderId !== claim.userId ? rows[0].finderId : null
  const created = await pool.query(
    `INSERT INTO "conversations" ("kind", "title", "itemId", "claimId") VALUES ('delivery', $1, $2, $3)
     ON CONFLICT ("claimId") DO UPDATE SET "status" = 'open', "updatedAt" = now() RETURNING "id"`,
    [`Entrega de ${claim.item}`, claim.itemId, claim.id],
  )
  const conversationId = created.rows[0].id
  await pool.query(`INSERT INTO "conversation_members" ("conversationId", "userId", "role", "lastReadAt") VALUES ($1, $2, 'owner', now() - interval '1 second') ON CONFLICT DO NOTHING`, [conversationId, claim.userId])
  if (finderId) await pool.query(`INSERT INTO "conversation_members" ("conversationId", "userId", "role", "lastReadAt") VALUES ($1, $2, 'finder', now() - interval '1 second') ON CONFLICT DO NOTHING`, [conversationId, finderId])
  await systemMessage(
    conversationId,
    finderId
      ? `La administración verificó al dueño de "${claim.item}". Acuerden aquí un lugar dentro del campus y una hora para la entrega. Cuando el dueño lo reciba, debe presionar "Ya lo recibí".${note ? ` Nota de la administración: ${note}` : ''}`
      : `La administración verificó tu solicitud. "${claim.item}" está bajo resguardo de la administración: escribe aquí para acordar cuándo pasar por él.${note ? ` Nota: ${note}` : ''}`,
  )
  return finderId
}

async function closeDeliveryConversation(claimId: number, body: string) {
  const { rows } = await pool.query(`UPDATE "conversations" SET "status" = 'closed' WHERE "claimId" = $1 RETURNING "id"`, [claimId])
  if (rows[0]) await systemMessage(rows[0].id, body)
}

async function canAccessConversation(conversationId: number, user: AppUser) {
  if (user.role === 'admin') return true
  const { rowCount } = await pool.query('SELECT 1 FROM "conversation_members" WHERE "conversationId" = $1 AND "userId" = $2', [conversationId, user.id])
  return Boolean(rowCount)
}

export async function getConversation(conversationId: number): Promise<{ ok: true; chat: ChatDetail } | { ok: false; error: string }> {
  try {
    const user = await requireUser()
    if (!(await canAccessConversation(conversationId, user))) return { ok: false, error: 'No tienes acceso a esta conversación.' }
    const [conversation, members, messages] = await Promise.all([
      pool.query(`SELECT c.*, cl."status" AS "claimStatus", i."folio" AS "itemFolio" FROM "conversations" c
        LEFT JOIN "claims" cl ON cl."id" = c."claimId" LEFT JOIN "items" i ON i."id" = c."itemId" WHERE c."id" = $1`, [conversationId]),
      pool.query(`SELECT m."userId", m."role", u."name", u."role" AS "userRole" FROM "conversation_members" m JOIN "user" u ON u."id" = m."userId" WHERE m."conversationId" = $1`, [conversationId]),
      pool.query(`SELECT msg."id", msg."body", msg."userId", msg."createdAt", u."name", u."role" AS "userRole" FROM "messages" msg
        LEFT JOIN "user" u ON u."id" = msg."userId" WHERE msg."conversationId" = $1 ORDER BY msg."createdAt" ASC, msg."id" ASC LIMIT 300`, [conversationId]),
    ])
    const info = conversation.rows[0]
    if (!info) return { ok: false, error: 'La conversación ya no existe.' }
    await pool.query('UPDATE "conversation_members" SET "lastReadAt" = now() WHERE "conversationId" = $1 AND "userId" = $2', [conversationId, user.id])
    const roleNames: Record<string, string> = { owner: 'dueño', finder: 'quien lo encontró', admin: 'administración', student: 'estudiante' }
    const time = (value: Date) => new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value)).replace('.', '')
    return {
      ok: true,
      chat: {
        id: info.id,
        title: info.title,
        kind: info.kind,
        status: info.status,
        myRole: members.rows.find((member) => member.userId === user.id)?.role ?? (user.role === 'admin' ? 'admin' : null),
        claimStatus: info.claimStatus,
        itemFolio: info.itemFolio,
        members: members.rows.map((member) => `${member.name} (${member.userRole === 'admin' ? 'administración' : roleNames[member.role] ?? 'estudiante'})`),
        messages: messages.rows.map((row) => ({
          id: row.id,
          body: row.body,
          author: row.userId ? (row.userRole === 'admin' ? `${row.name} · Administración` : row.name) : null,
          mine: row.userId === user.id,
          system: !row.userId,
          isAdmin: row.userRole === 'admin',
          time: time(row.createdAt),
        })),
      },
    }
  } catch (error) {
    return failure(error) as { ok: false; error: string }
  }
}

export async function sendMessage(conversationId: number, body: string): Promise<ActionResult> {
  try {
    const user = await requireUser()
    const text = body?.trim()
    if (!text) return { ok: false, error: 'Escribe un mensaje.' }
    if (text.length > MAX_MESSAGE_LENGTH) return { ok: false, error: `El mensaje es muy largo (máximo ${MAX_MESSAGE_LENGTH} caracteres).` }
    if (!(await canAccessConversation(conversationId, user))) return { ok: false, error: 'No tienes acceso a esta conversación.' }
    const { rows } = await pool.query('SELECT "status" FROM "conversations" WHERE "id" = $1', [conversationId])
    if (!rows[0]) return { ok: false, error: 'La conversación ya no existe.' }
    if (rows[0].status === 'closed') return { ok: false, error: 'Esta conversación ya está cerrada.' }
    if (user.role === 'admin') {
      await pool.query(`INSERT INTO "conversation_members" ("conversationId", "userId", "role") VALUES ($1, $2, 'admin') ON CONFLICT DO NOTHING`, [conversationId, user.id])
    }
    await pool.query('INSERT INTO "messages" ("conversationId", "userId", "body") VALUES ($1, $2, $3)', [conversationId, user.id, text])
    await pool.query('UPDATE "conversations" SET "updatedAt" = now() WHERE "id" = $1', [conversationId])
    await pool.query('UPDATE "conversation_members" SET "lastReadAt" = now() WHERE "conversationId" = $1 AND "userId" = $2', [conversationId, user.id])
    return { ok: true }
  } catch (error) {
    return failure(error)
  }
}

// El estudiante abre (o retoma) su conversación con la administración
export async function startSupportConversation(): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  try {
    const user = await requireUser()
    if (user.role === 'admin') return { ok: false, error: 'La administración responde desde las conversaciones de los estudiantes.' }
    const existing = await pool.query(
      `SELECT c."id" FROM "conversations" c JOIN "conversation_members" m ON m."conversationId" = c."id"
       WHERE c."kind" = 'support' AND m."userId" = $1 ORDER BY c."createdAt" DESC LIMIT 1`,
      [user.id],
    )
    if (existing.rows[0]) {
      await pool.query(`UPDATE "conversations" SET "status" = 'open' WHERE "id" = $1`, [existing.rows[0].id])
      return { ok: true, id: existing.rows[0].id }
    }
    const created = await pool.query(`INSERT INTO "conversations" ("kind", "title") VALUES ('support', $1) RETURNING "id"`, [`Ayuda · ${user.name}`])
    const id = created.rows[0].id
    await pool.query(`INSERT INTO "conversation_members" ("conversationId", "userId", "role") VALUES ($1, $2, 'student')`, [id, user.id])
    await systemMessage(id, 'Escribe tu duda para la administración: un reporte, una entrega o un problema con tu cuenta. Te responderán por este medio.')
    revalidatePath('/')
    return { ok: true, id }
  } catch (error) {
    return failure(error) as { ok: false; error: string }
  }
}

// Avisos dentro del chat de entrega
export async function markHandedOver(conversationId: number): Promise<ActionResult> {
  try {
    const user = await requireUser()
    const { rows } = await pool.query(
      `SELECT c."id", c."status", m."role" FROM "conversations" c JOIN "conversation_members" m ON m."conversationId" = c."id" AND m."userId" = $2 WHERE c."id" = $1 AND c."kind" IN ('delivery', 'contact')`,
      [conversationId, user.id],
    )
    if (!rows[0] || rows[0].role !== 'finder') return { ok: false, error: 'Solo quien encontró el objeto puede avisar que lo entregó.' }
    if (rows[0].status === 'closed') return { ok: false, error: 'Esta entrega ya está cerrada.' }
    await systemMessage(conversationId, `${user.name} indica que ya entregó el objeto. Dueño: cuando lo tengas contigo, presiona "Ya lo recibí" para cerrar el caso.`)
    return { ok: true, message: 'Se avisó al dueño. El caso se cerrará cuando confirme que lo recibió.' }
  } catch (error) {
    return failure(error)
  }
}

export async function confirmReceived(conversationId: number): Promise<ActionResult> {
  try {
    const user = await requireUser()
    const { rows } = await pool.query(
      `SELECT c."id", c."claimId", c."status", m."role", cl."status" AS "claimStatus", cl."itemId", i."name" AS "item"
       FROM "conversations" c JOIN "conversation_members" m ON m."conversationId" = c."id" AND m."userId" = $2
       JOIN "claims" cl ON cl."id" = c."claimId" JOIN "items" i ON i."id" = cl."itemId"
       WHERE c."id" = $1 AND c."kind" = 'delivery'`,
      [conversationId, user.id],
    )
    const info = rows[0]
    if (!info || info.role !== 'owner') return { ok: false, error: 'Solo el dueño del objeto puede confirmar que lo recibió.' }
    if (info.claimStatus !== 'approved') return { ok: false, error: 'Esta entrega ya fue registrada.' }
    await pool.query(`UPDATE "claims" SET "status" = 'delivered', "updatedAt" = now() WHERE "id" = $1`, [info.claimId])
    await pool.query(`UPDATE "items" SET "status" = 'returned', "updatedAt" = now() WHERE "id" = $1`, [info.itemId])
    await closeDeliveryConversation(info.claimId, `${user.name} confirmó que recibió "${info.item}". ¡Caso cerrado, gracias por ayudar!`)
    const finders = await pool.query(`SELECT "userId" FROM "conversation_members" WHERE "conversationId" = $1 AND "role" = 'finder'`, [conversationId])
    for (const finder of finders.rows) await notify(finder.userId, 'Entrega confirmada', `El dueño confirmó que recibió "${info.item}". ¡Gracias por ayudar a que regresara!`)
    revalidatePath('/')
    return { ok: true, message: '¡Listo! La entrega quedó registrada.' }
  } catch (error) {
    return failure(error)
  }
}

// ---------- Términos y documento propio ----------

export async function acceptTerms(): Promise<ActionResult> {
  try {
    const user = await requireUser({ allowPending: true })
    await pool.query('UPDATE "user" SET "termsAcceptedAt" = now(), "updatedAt" = now() WHERE "id" = $1', [user.id])
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return failure(error)
  }
}

// El usuario puede ver el documento que subió para su verificación
export async function getMyIdDocument(): Promise<{ ok: true; image: string; status: string; note: string | null; uploadedAt: string } | { ok: false; error: string }> {
  try {
    const user = await requireUser({ allowPending: true })
    const { rows } = await pool.query('SELECT "image", "status", "adminNote", "uploadedAt" FROM "id_documents" WHERE "userId" = $1', [user.id])
    if (!rows[0]) return { ok: false, error: 'Todavía no has subido tu documento.' }
    const uploadedAt = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(rows[0].uploadedAt)).replace('.', '')
    return { ok: true, image: rows[0].image, status: rows[0].status, note: rows[0].adminNote, uploadedAt }
  } catch (error) {
    return failure(error) as { ok: false; error: string }
  }
}

// ---------- Objetos perdidos: "Lo encontré" ----------

// Quien encontró un objeto reportado como perdido abre un chat con su dueño
export async function contactLostOwner(itemId: number): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  try {
    const user = await requireUser()
    const { rows } = await pool.query(
      `SELECT i."id", i."name", i."status", i."itemType", r."userId" AS "ownerId" FROM "items" i LEFT JOIN "reports" r ON r."id" = i."reportId" WHERE i."id" = $1`,
      [itemId],
    )
    const item = rows[0]
    if (!item || item.itemType !== 'lost') return { ok: false, error: 'Este objeto no está reportado como perdido.' }
    if (item.status !== 'available') return { ok: false, error: 'Este objeto ya no está disponible.' }
    if (!item.ownerId) return { ok: false, error: 'No se encontró a quien reportó el objeto. Escribe a la administración.' }
    if (item.ownerId === user.id) return { ok: false, error: 'Este es tu propio reporte.' }

    const existing = await pool.query(
      `SELECT c."id" FROM "conversations" c JOIN "conversation_members" m ON m."conversationId" = c."id" AND m."userId" = $2
       WHERE c."kind" = 'contact' AND c."itemId" = $1 LIMIT 1`,
      [itemId, user.id],
    )
    if (existing.rows[0]) return { ok: true, id: existing.rows[0].id }

    const created = await pool.query(`INSERT INTO "conversations" ("kind", "title", "itemId") VALUES ('contact', $1, $2) RETURNING "id"`, [`Se busca: ${item.name}`, itemId])
    const id = created.rows[0].id
    await pool.query(`INSERT INTO "conversation_members" ("conversationId", "userId", "role", "lastReadAt") VALUES ($1, $2, 'owner', now() - interval '1 second'), ($1, $3, 'finder', now())`, [id, item.ownerId, user.id])
    await systemMessage(id, `${user.name} cree haber encontrado "${item.name}". Platiquen aquí para confirmarlo (pregunten por detalles que solo el dueño conoce) y acuerden la entrega en un lugar público del campus. La administración puede ver esta conversación.`)
    await notify(item.ownerId, 'Alguien encontró tu objeto', `Una persona cree haber encontrado "${item.name}". Revisa tus mensajes.`)
    revalidatePath('/')
    return { ok: true, id }
  } catch (error) {
    return failure(error) as { ok: false; error: string }
  }
}

// El dueño de un objeto perdido confirma que ya lo recuperó
export async function confirmRecovered(conversationId: number): Promise<ActionResult> {
  try {
    const user = await requireUser()
    const { rows } = await pool.query(
      `SELECT c."id", c."status", c."itemId", m."role", i."name" AS "item", i."status" AS "itemStatus" FROM "conversations" c
       JOIN "conversation_members" m ON m."conversationId" = c."id" AND m."userId" = $2 JOIN "items" i ON i."id" = c."itemId"
       WHERE c."id" = $1 AND c."kind" = 'contact'`,
      [conversationId, user.id],
    )
    const info = rows[0]
    if (!info || info.role !== 'owner') return { ok: false, error: 'Solo el dueño puede confirmar que recuperó su objeto.' }
    if (info.itemStatus === 'returned') return { ok: false, error: 'Este objeto ya está registrado como recuperado.' }
    await pool.query(`UPDATE "items" SET "status" = 'returned', "updatedAt" = now() WHERE "id" = $1`, [info.itemId])
    await pool.query(`UPDATE "conversations" SET "status" = 'closed' WHERE "itemId" = $1 AND "kind" = 'contact' AND "id" <> $2`, [info.itemId, conversationId])
    await pool.query(`UPDATE "conversations" SET "status" = 'closed' WHERE "id" = $1`, [conversationId])
    await systemMessage(conversationId, `${user.name} confirmó que recuperó "${info.item}". ¡Caso cerrado, gracias por ayudar!`)
    const finders = await pool.query(`SELECT "userId" FROM "conversation_members" WHERE "conversationId" = $1 AND "role" = 'finder'`, [conversationId])
    for (const finder of finders.rows) await notify(finder.userId, 'Objeto recuperado', `El dueño confirmó que recuperó "${info.item}". ¡Gracias por ayudar!`)
    revalidatePath('/')
    return { ok: true, message: '¡Qué bueno que lo recuperaste! El caso quedó cerrado.' }
  } catch (error) {
    return failure(error)
  }
}

// ---------- Recuperar contraseña por correo institucional ----------

// Acepta el No.Control (estudiantes) o el correo institucional (personal).
// Por seguridad, la respuesta es la misma aunque la cuenta no exista.
export async function requestPasswordResetEmail(identifier: string): Promise<ActionResult> {
  try {
    await ensureDatabase()
    const value = identifier?.trim().toLowerCase() ?? ''
    if (!/^\d{8}$/.test(value) && !/^[^\s@]+@pachuca\.tecnm\.mx$/.test(value)) {
      return { ok: false, error: 'Escribe tu No.Control de 8 dígitos o tu correo institucional @pachuca.tecnm.mx.' }
    }
    if (!emailConfigured() || !(await verifyEmailConnection())) {
      return { ok: false, error: 'El envío de correos no está disponible en este momento. Acude al Departamento de Sistemas para restablecer tu contraseña.' }
    }
    const { rows } = await pool.query(
      `SELECT "email" FROM "user" WHERE ("username" = $1 OR lower("email") = $1) AND "status" IN ('active', 'pending') LIMIT 1`,
      [value],
    )
    if (rows[0]) {
      await auth.api.requestPasswordReset({ body: { email: rows[0].email, redirectTo: '/restablecer' }, headers: await headers() })
    }
    const masked = rows[0] ? rows[0].email.replace(/^(.{2}).*(@.*)$/, '$1•••$2') : null
    return {
      ok: true,
      message: masked
        ? `Te enviamos un enlace a ${masked}. Revisa tu bandeja de entrada (y la carpeta de correo no deseado). El enlace vence en 1 hora.`
        : 'Si la cuenta existe, te enviamos un enlace a tu correo institucional. Revisa tu bandeja de entrada y la carpeta de correo no deseado.',
    }
  } catch {
    return { ok: false, error: 'No se pudo enviar el correo. Inténtalo de nuevo en unos minutos.' }
  }
}
