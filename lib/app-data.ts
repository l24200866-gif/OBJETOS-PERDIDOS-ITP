import { pool } from '@/lib/db'
import { ensureDatabase } from '@/lib/db/setup'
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
  }
}

async function loadAdminData(): Promise<AdminData> {
  const [metrics, weeklyRows, reports, claims, archivedItems, archivedReports, archivedClaims, users] = await Promise.all([
    pool.query(`SELECT
      (SELECT count(*)::int FROM "reports" WHERE "status" = 'review') AS "pendingReports",
      (SELECT count(*)::int FROM "claims" WHERE "status" IN ('review', 'approved')) AS "openClaims",
      (SELECT count(*)::int FROM "items" WHERE "status" = 'available') AS "availableItems",
      (SELECT count(*)::int FROM "items" WHERE "status" = 'returned' AND date_trunc('month', "updatedAt") = date_trunc('month', now())) AS "returnedThisMonth"`),
    pool.query(`SELECT "createdAt" FROM "reports" WHERE "createdAt" > now() - interval '7 days'
      UNION ALL SELECT "createdAt" FROM "claims" WHERE "createdAt" > now() - interval '7 days'`),
    pool.query(`SELECT r.*, u."name" AS "student", u."username" FROM "reports" r JOIN "user" u ON u."id" = r."userId"
      WHERE r."status" = 'review' ORDER BY r."createdAt" ASC`),
    pool.query(`SELECT c.*, i."name" AS "item", i."folio" AS "itemFolio", u."name" AS "student", u."username" FROM "claims" c
      JOIN "items" i ON i."id" = c."itemId" JOIN "user" u ON u."id" = c."userId"
      WHERE c."status" IN ('review', 'approved') ORDER BY c."createdAt" ASC`),
    pool.query(`SELECT "folio", "name", "status", "updatedAt" FROM "items" WHERE "status" IN ('returned', 'archived') ORDER BY "updatedAt" DESC LIMIT 50`),
    pool.query(`SELECT "folio", "name", "createdAt" FROM "reports" WHERE "status" = 'rejected' ORDER BY "createdAt" DESC LIMIT 50`),
    pool.query(`SELECT c."folio", i."name", c."updatedAt" FROM "claims" c JOIN "items" i ON i."id" = c."itemId" WHERE c."status" = 'rejected' ORDER BY c."updatedAt" DESC LIMIT 50`),
    pool.query(`SELECT "id", "username", "name", "program", "role" FROM "user" ORDER BY "createdAt" DESC`),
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

  const archived = [
    ...archivedItems.rows.map((row) => ({ folio: row.folio, title: row.name, status: row.status === 'returned' ? 'Entregado' : 'Archivado', date: longDate(row.updatedAt), sort: new Date(row.updatedAt).getTime() })),
    ...archivedReports.rows.map((row) => ({ folio: row.folio, title: row.name, status: 'Reporte rechazado', date: longDate(row.createdAt), sort: new Date(row.createdAt).getTime() })),
    ...archivedClaims.rows.map((row) => ({ folio: row.folio, title: row.name, status: 'Solicitud rechazada', date: longDate(row.updatedAt), sort: new Date(row.updatedAt).getTime() })),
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
    users: users.rows,
  }
}

export async function loadAppData(user: AppUser): Promise<AppData> {
  await ensureDatabase()

  const [items, categories, returned, reports, claims, notifications] = await Promise.all([
    pool.query(`SELECT * FROM "items" WHERE "status" = 'available' ORDER BY "foundAt" DESC`),
    pool.query(`SELECT "id", "name" FROM "categories" ORDER BY "name"`),
    pool.query(`SELECT count(*)::int AS total FROM "items" WHERE "status" = 'returned'`),
    pool.query(`SELECT * FROM "reports" WHERE "userId" = $1 ORDER BY "createdAt" DESC`, [user.id]),
    pool.query(`SELECT c.*, i."name" AS "item" FROM "claims" c JOIN "items" i ON i."id" = c."itemId" WHERE c."userId" = $1 ORDER BY c."createdAt" DESC`, [user.id]),
    pool.query(`SELECT * FROM "notifications" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 20`, [user.id]),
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
    admin: user.role === 'admin' ? await loadAdminData() : null,
  }
}
