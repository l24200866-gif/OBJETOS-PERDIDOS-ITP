import { pool } from '@/lib/db'
import { ensureDatabase } from '@/lib/db/setup'
import { semesterFromControlNumber } from '@/lib/campus'
import {
  claimStatusLabels,
  reportStatusLabels,
  type AdminData,
  type AppData,
  type AppUser,
  type CatalogItem,
} from '@/lib/app-types'

const TIME_ZONE = 'America/Mexico_City'

function dayKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date)
}

function clock(date: Date) {
  return new Intl.DateTimeFormat('es-MX', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(date)
}

function shortDay(date: Date) {
  return new Intl.DateTimeFormat('es-MX', { timeZone: TIME_ZONE, day: '2-digit', month: 'short' }).format(date).replace('.', '')
}

// "Hoy, 10:42", "Ayer, 16:18" o "18 nov, 12:05"
export function friendlyDate(value: Date | string) {
  const date = new Date(value)
  const today = new Date()
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
  if (dayKey(date) === dayKey(today)) return `Hoy, ${clock(date)}`
  if (dayKey(date) === dayKey(yesterday)) return `Ayer, ${clock(date)}`
  return `${shortDay(date)}, ${clock(date)}`
}

export function longDate(value: Date | string) {
  return new Intl.DateTimeFormat('es-MX', { timeZone: TIME_ZONE, day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(value))
    .replace('.', '')
}

function plainDate(value: Date | string) {
  // Fechas tipo DATE (sin hora): se muestran tal cual
  const date = new Date(value)
  return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }).format(date).replace('.', '')
}

function mapItem(row: Record<string, any>): CatalogItem {
  return {
    itemId: row.id,
    id: String(row.id),
    name: row.name,
    category: row.category,
    location: row.location,
    date: friendlyDate(row.foundAt),
    kind: row.kind,
    color: row.color,
    image: row.image,
    description: row.description,
    reference: row.folio,
    status: row.status,
    itemType: row.itemType === 'lost' ? 'lost' : 'found',
    isMine: Boolean(row.isMine),
  }
}

function isoDate(value: Date | string) {
  return new Date(value).toISOString().slice(0, 10)
}

async function loadAdminData(): Promise<AdminData> {
  const [metrics, weeklyRows, reports, claims, archivedItems, archivedReports, archivedClaims, published, users] = await Promise.all([
    pool.query(`SELECT
      (SELECT count(*)::int FROM "items" WHERE "reviewedAt" IS NULL AND "status" IN ('available', 'in_claim')) AS "pendingReports",
      (SELECT count(*)::int FROM "claims" WHERE "status" IN ('review', 'approved')) AS "openClaims",
      (SELECT count(*)::int FROM "items" WHERE "status" = 'available') AS "availableItems",
      (SELECT count(*)::int FROM "items" WHERE "status" = 'returned' AND date_trunc('month', "updatedAt") = date_trunc('month', now())) AS "returnedThisMonth",
      (SELECT count(*)::int FROM "user" WHERE "status" = 'pending') AS "pendingAccounts",
      (SELECT count(*)::int FROM "id_documents" d JOIN "user" u ON u."id" = d."userId" WHERE d."status" = 'uploaded' AND u."status" = 'active') AS "pendingIds"`),
    pool.query(`SELECT "createdAt" FROM "reports" WHERE "createdAt" > now() - interval '7 days'
      UNION ALL SELECT "createdAt" FROM "claims" WHERE "createdAt" > now() - interval '7 days'`),
    // Publicaciones nuevas que la administración todavía no revisa
    pool.query(`SELECT r.*, u."name" AS "student", u."username" FROM "reports" r JOIN "user" u ON u."id" = r."userId"
      JOIN "items" i ON i."reportId" = r."id"
      WHERE i."reviewedAt" IS NULL AND i."status" IN ('available', 'in_claim') ORDER BY r."createdAt" ASC`),
    pool.query(`SELECT c.*, i."name" AS "item", i."folio" AS "itemFolio", u."name" AS "student", u."username" FROM "claims" c
      JOIN "items" i ON i."id" = c."itemId" JOIN "user" u ON u."id" = c."userId"
      WHERE c."status" IN ('review', 'approved') ORDER BY c."createdAt" ASC`),
    // Objetos entregados o retirados, con quién lo reportó y quién lo recibió
    pool.query(`SELECT i.*, r."type" AS "reportType", ru."name" AS "reportedBy", ru."username" AS "reportedByUsername",
        c."folio" AS "claimFolio", c."details" AS "claimDetails", c."adminComment" AS "claimComment", cu."name" AS "claimant", cu."username" AS "claimantUsername"
      FROM "items" i
      LEFT JOIN "reports" r ON r."id" = i."reportId"
      LEFT JOIN "user" ru ON ru."id" = r."userId"
      LEFT JOIN LATERAL (SELECT * FROM "claims" WHERE "itemId" = i."id" AND "status" = 'delivered' ORDER BY "updatedAt" DESC LIMIT 1) c ON true
      LEFT JOIN "user" cu ON cu."id" = c."userId"
      WHERE i."status" IN ('returned', 'archived') ORDER BY i."updatedAt" DESC LIMIT 100`),
    pool.query(`SELECT r.*, u."name" AS "student", u."username" FROM "reports" r JOIN "user" u ON u."id" = r."userId"
      WHERE r."status" = 'rejected' ORDER BY r."createdAt" DESC LIMIT 100`),
    pool.query(`SELECT c.*, i."name" AS "item", i."category", i."location", i."description", i."image", i."foundAt", u."name" AS "claimant", u."username"
      FROM "claims" c JOIN "items" i ON i."id" = c."itemId" JOIN "user" u ON u."id" = c."userId"
      WHERE c."status" = 'rejected' ORDER BY c."updatedAt" DESC LIMIT 100`),
    pool.query(`SELECT i.*, ru."name" AS "reportedBy", r."id" AS "reportId" FROM "items" i
      LEFT JOIN "reports" r ON r."id" = i."reportId" LEFT JOIN "user" ru ON ru."id" = r."userId"
      WHERE i."status" IN ('available', 'in_claim') ORDER BY i."foundAt" DESC`),
    pool.query(`SELECT u."id", u."username", u."name", u."email", u."program", u."role", u."status", u."accountType", u."createdAt",
        d."status" AS "idStatus", d."adminNote" AS "idNote", d."uploadedAt" AS "idUploadedAt"
      FROM "user" u LEFT JOIN "id_documents" d ON d."userId" = u."id"
      ORDER BY CASE WHEN u."status" = 'pending' THEN 0 WHEN d."status" = 'uploaded' THEN 1 ELSE 2 END, u."createdAt" DESC`),
  ])

  // Actividad de los últimos 7 días (reportes + solicitudes)
  const days: { key: string; label: string; total: number }[] = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(Date.now() - offset * 24 * 60 * 60 * 1000)
    const label = new Intl.DateTimeFormat('es-MX', { timeZone: TIME_ZONE, weekday: 'short' }).format(date).replace('.', '')
    days.push({ key: dayKey(date), label: label.charAt(0).toUpperCase() + label.slice(1, 3), total: 0 })
  }
  for (const row of weeklyRows.rows) {
    const day = days.find((entry) => entry.key === dayKey(new Date(row.createdAt)))
    if (day) day.total += 1
  }

  const typeLabel = (type: string | null) => (type === 'found' ? 'Objeto encontrado' : type === 'lost' ? 'Objeto perdido' : null)
  const withUser = (name: string | null, username: string | null) => (name ? `${name}${username ? ` · ${username}` : ''}` : null)

  const archived = [
    ...archivedItems.rows.map((row) => ({
      key: `item-${row.id}`,
      folio: row.folio,
      title: row.name,
      status: row.status === 'returned' ? 'Entregado' : 'Retirado del catálogo',
      date: longDate(row.updatedAt),
      category: row.category,
      location: row.location,
      description: row.description,
      image: row.image,
      foundAt: longDate(row.foundAt),
      reportedBy: withUser(row.reportedBy, row.reportedByUsername),
      reportType: typeLabel(row.reportType),
      claimant: withUser(row.claimant, row.claimantUsername),
      claimDetails: row.claimDetails,
      claimFolio: row.claimFolio,
      adminComment: row.status === 'archived' ? row.adminNote : row.claimComment,
      sort: new Date(row.updatedAt).getTime(),
    })),
    ...archivedReports.rows.map((row) => ({
      key: `report-${row.id}`,
      folio: row.folio,
      title: row.name,
      status: 'Reporte rechazado',
      date: longDate(row.createdAt),
      category: row.category,
      location: row.location,
      description: row.description,
      image: row.image,
      foundAt: plainDate(row.date),
      reportedBy: withUser(row.student, row.username),
      reportType: typeLabel(row.type),
      claimant: null,
      claimDetails: null,
      claimFolio: null,
      adminComment: row.adminComment,
      sort: new Date(row.createdAt).getTime(),
    })),
    ...archivedClaims.rows.map((row) => ({
      key: `claim-${row.id}`,
      folio: row.folio,
      title: row.item,
      status: 'Solicitud rechazada',
      date: longDate(row.updatedAt),
      category: row.category,
      location: row.location,
      description: row.description,
      image: row.image,
      foundAt: longDate(row.foundAt),
      reportedBy: null,
      reportType: null,
      claimant: withUser(row.claimant, row.username),
      claimDetails: row.details,
      claimFolio: row.folio,
      adminComment: row.adminComment,
      sort: new Date(row.updatedAt).getTime(),
    })),
  ].sort((a, b) => b.sort - a.sort).map(({ sort, ...rest }) => rest)

  return {
    metrics: metrics.rows[0],
    weekly: days.map(({ label, total }) => ({ label, total })),
    weeklyTotal: weeklyRows.rowCount ?? 0,
    reports: reports.rows.map((row) => ({
      id: row.id,
      folio: row.folio,
      type: row.type,
      name: row.name,
      category: row.category,
      date: plainDate(row.date),
      dateValue: isoDate(row.date),
      description: row.description,
      location: row.location,
      image: row.image,
      status: row.status,
      student: row.student,
      username: row.username,
      createdAt: friendlyDate(row.createdAt),
    })),
    claims: claims.rows.map((row) => ({
      id: row.id,
      folio: row.folio,
      item: row.item,
      itemFolio: row.itemFolio,
      student: row.student,
      username: row.username,
      details: row.details,
      status: row.status,
      date: longDate(row.createdAt),
    })),
    archived,
    published: published.rows.map((row) => ({
      id: row.id,
      folio: row.folio,
      name: row.name,
      category: row.category,
      location: row.location,
      description: row.description,
      image: row.image,
      kind: row.kind,
      status: row.status,
      foundAt: longDate(row.foundAt),
      reportedBy: row.reportedBy,
      itemType: row.itemType === 'lost' ? 'lost' : 'found',
      reviewed: Boolean(row.reviewedAt),
    })),
    users: users.rows.map((row) => ({
      id: row.id,
      username: row.username ?? '',
      name: row.name,
      email: row.email,
      program: row.program,
      role: row.role,
      status: row.status,
      semester: row.role === 'admin' || row.accountType === 'staff' ? null : semesterFromControlNumber(row.username ?? '')?.semester ?? null,
      createdAt: longDate(row.createdAt),
      idStatus: row.idStatus ?? 'missing',
      idNote: row.idNote ?? null,
      idUploadedAt: row.idUploadedAt ? friendlyDate(row.idUploadedAt) : null,
      accountType: row.accountType ?? 'student',
    })),
  }
}

export async function loadAppData(user: AppUser): Promise<AppData> {
  await ensureDatabase()

  const [items, categories, returned, reports, claims, notifications, conversations] = await Promise.all([
    pool.query(`SELECT i.*, (r."userId" = $1) AS "isMine" FROM "items" i LEFT JOIN "reports" r ON r."id" = i."reportId"
      WHERE i."status" = 'available' ORDER BY i."foundAt" DESC`, [user.id]),
    pool.query(`SELECT "id", "name" FROM "categories" ORDER BY "name"`),
    pool.query(`SELECT count(*)::int AS total FROM "items" WHERE "status" = 'returned'`),
    pool.query(`SELECT * FROM "reports" WHERE "userId" = $1 ORDER BY "createdAt" DESC`, [user.id]),
    pool.query(`SELECT c.*, i."name" AS "item" FROM "claims" c JOIN "items" i ON i."id" = c."itemId" WHERE c."userId" = $1 ORDER BY c."createdAt" DESC`, [user.id]),
    pool.query(`SELECT * FROM "notifications" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 20`, [user.id]),
    // Conversaciones: el estudiante ve las suyas; la administración ve todas
    pool.query(`SELECT c."id", c."title", c."kind", c."status", c."updatedAt",
        (SELECT "body" FROM "messages" WHERE "conversationId" = c."id" ORDER BY "createdAt" DESC, "id" DESC LIMIT 1) AS "lastMessage",
        (SELECT count(*)::int FROM "messages" msg WHERE msg."conversationId" = c."id" AND (msg."userId" IS DISTINCT FROM $1)
          AND msg."createdAt" > COALESCE(me."lastReadAt", 'epoch'::timestamptz)
          AND ($2 = false OR me."userId" IS NOT NULL OR c."kind" = 'support')
          AND (msg."userId" IS NOT NULL OR me."userId" IS NOT NULL)) AS "unread"
      FROM "conversations" c
      LEFT JOIN "conversation_members" me ON me."conversationId" = c."id" AND me."userId" = $1
      WHERE $2 = true OR me."userId" IS NOT NULL
      ORDER BY c."updatedAt" DESC LIMIT 100`, [user.id, user.role === 'admin']),
  ])

  const records = [
    ...reports.rows.map((row) => ({
      reference: row.folio,
      title: row.name,
      kind: 'Reporte' as const,
      status: reportStatusLabels[row.status] ?? row.status,
      date: longDate(row.createdAt),
      comment: row.adminComment,
      sort: new Date(row.createdAt).getTime(),
    })),
    ...claims.rows.map((row) => ({
      reference: row.folio,
      title: row.item,
      kind: 'Solicitud' as const,
      status: claimStatusLabels[row.status] ?? row.status,
      date: longDate(row.createdAt),
      comment: row.adminComment,
      sort: new Date(row.createdAt).getTime(),
    })),
  ].sort((a, b) => b.sort - a.sort).map(({ sort, ...rest }) => rest)

  return {
    items: items.rows.map(mapItem),
    categories: categories.rows,
    returnedCount: returned.rows[0].total,
    records,
    notifications: notifications.rows.map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      read: row.read,
      time: friendlyDate(row.createdAt),
    })),
    conversations: conversations.rows.map((row) => ({
      id: row.id,
      title: row.title,
      kind: row.kind,
      status: row.status,
      lastMessage: row.lastMessage ?? '',
      lastAt: friendlyDate(row.updatedAt),
      unread: row.unread,
    })),
    admin: user.role === 'admin' ? await loadAdminData() : null,
  }
}

// Estado de la credencial del usuario: 'missing' (no ha subido), 'uploaded', 'verified' o 'rejected'
export async function getIdDocumentStatus(userId: string): Promise<{ status: string; note: string | null }> {
  const { rows } = await pool.query('SELECT "status", "adminNote" FROM "id_documents" WHERE "userId" = $1', [userId])
  return rows[0] ? { status: rows[0].status, note: rows[0].adminNote } : { status: 'missing', note: null }
}
