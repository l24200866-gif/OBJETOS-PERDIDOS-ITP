import { hashPassword } from 'better-auth/crypto'
import { pool } from '@/lib/db'
import { seedItems } from '@/lib/lost-found-data'

// Crea las tablas y los datos de prueba la primera vez que se usa la app.
// Así basta con conectar la base de datos (DATABASE_URL) para que todo funcione.

const tablesSql = `
CREATE TABLE IF NOT EXISTS "user" (
  "id" text PRIMARY KEY,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  "image" text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  "username" text UNIQUE,
  "displayUsername" text,
  "program" text,
  "role" text NOT NULL DEFAULT 'student',
  "status" text NOT NULL DEFAULT 'active',
  "accountType" text NOT NULL DEFAULT 'student',
  "termsAcceptedAt" timestamptz
);
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "role" text NOT NULL DEFAULT 'student';
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'active';
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "accountType" text NOT NULL DEFAULT 'student';
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" timestamptz;

CREATE TABLE IF NOT EXISTS "session" (
  "id" text PRIMARY KEY,
  "expiresAt" timestamp NOT NULL,
  "token" text NOT NULL UNIQUE,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "account" (
  "id" text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamp,
  "refreshTokenExpiresAt" timestamp,
  "scope" text,
  "password" text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "verification" (
  "id" text PRIMARY KEY,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expiresAt" timestamp NOT NULL,
  "createdAt" timestamp DEFAULT now(),
  "updatedAt" timestamp DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS obj_folio_seq START 50;
CREATE SEQUENCE IF NOT EXISTS sol_folio_seq START 20;

CREATE TABLE IF NOT EXISTS "categories" (
  "id" serial PRIMARY KEY,
  "name" text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "reports" (
  "id" serial PRIMARY KEY,
  "folio" text NOT NULL UNIQUE,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "type" text NOT NULL,
  "name" text NOT NULL,
  "category" text NOT NULL,
  "date" date NOT NULL,
  "description" text NOT NULL,
  "location" text NOT NULL,
  "image" text,
  "status" text NOT NULL DEFAULT 'review',
  "adminComment" text,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "items" (
  "id" serial PRIMARY KEY,
  "folio" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "category" text NOT NULL,
  "location" text NOT NULL,
  "description" text NOT NULL,
  "kind" text NOT NULL DEFAULT 'other',
  "color" text NOT NULL DEFAULT 'blue',
  "image" text,
  "status" text NOT NULL DEFAULT 'available',
  "reportId" integer REFERENCES "reports"("id") ON DELETE SET NULL,
  "adminNote" text,
  "foundAt" timestamptz NOT NULL DEFAULT now(),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE "items" ADD COLUMN IF NOT EXISTS "adminNote" text;
ALTER TABLE "items" ADD COLUMN IF NOT EXISTS "itemType" text NOT NULL DEFAULT 'found';
ALTER TABLE "items" ADD COLUMN IF NOT EXISTS "reviewedAt" timestamptz;

CREATE TABLE IF NOT EXISTS "claims" (
  "id" serial PRIMARY KEY,
  "folio" text NOT NULL UNIQUE,
  "itemId" integer NOT NULL REFERENCES "items"("id") ON DELETE CASCADE,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "details" text NOT NULL,
  "status" text NOT NULL DEFAULT 'review',
  "adminComment" text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "id_documents" (
  "userId" text PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "image" text NOT NULL,
  "status" text NOT NULL DEFAULT 'uploaded',
  "adminNote" text,
  "uploadedAt" timestamptz NOT NULL DEFAULT now(),
  "reviewedAt" timestamptz
);

CREATE TABLE IF NOT EXISTS "conversations" (
  "id" serial PRIMARY KEY,
  "kind" text NOT NULL DEFAULT 'support',
  "title" text NOT NULL,
  "itemId" integer REFERENCES "items"("id") ON DELETE SET NULL,
  "claimId" integer UNIQUE REFERENCES "claims"("id") ON DELETE CASCADE,
  "status" text NOT NULL DEFAULT 'open',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "conversation_members" (
  "conversationId" integer NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "role" text NOT NULL DEFAULT 'student',
  "lastReadAt" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("conversationId", "userId")
);

CREATE TABLE IF NOT EXISTS "messages" (
  "id" serial PRIMARY KEY,
  "conversationId" integer NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "userId" text REFERENCES "user"("id") ON DELETE SET NULL,
  "body" text NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "messages_conversation_idx" ON "messages" ("conversationId", "createdAt");

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" serial PRIMARY KEY,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "message" text NOT NULL,
  "read" boolean NOT NULL DEFAULT false,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
`

export const defaultCategories = ['Documentos', 'Tecnología', 'Accesorios', 'Ropa', 'Útiles escolares', 'Otros']

// Cuentas de prueba para la demostración
export const demoAccounts = [
  { id: 'admin-itp', username: '00000001', password: 'Admin12345', name: 'Administrador ITP', email: 'admin@pachuca.tecnm.mx', program: null, role: 'admin' },
  { id: 'demo-student', username: '24200866', password: 'Prueba12345', name: 'Marisa Bautista', email: 'marisa.demo@pachuca.tecnm.mx', program: 'Ing. en TIC', role: 'student' },
]

async function createAccountIfMissing(account: (typeof demoAccounts)[number]) {
  const existing = await pool.query('SELECT "id" FROM "user" WHERE "username" = $1', [account.username])
  if (existing.rowCount) {
    if (account.role === 'admin') await pool.query('UPDATE "user" SET "role" = $1 WHERE "username" = $2', ['admin', account.username])
    return
  }
  const passwordHash = await hashPassword(account.password)
  await pool.query(
    'INSERT INTO "user" ("id", "name", "email", "emailVerified", "username", "displayUsername", "program", "role") VALUES ($1, $2, $3, true, $4, $4, $5, $6) ON CONFLICT DO NOTHING',
    [account.id, account.name, account.email, account.username, account.program, account.role],
  )
  await pool.query(
    'INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password") VALUES ($1, $2, $3, $2, $4) ON CONFLICT DO NOTHING',
    [`${account.id}-credential`, account.id, 'credential', passwordHash],
  )
}

async function seed() {
  for (const name of defaultCategories) {
    await pool.query('INSERT INTO "categories" ("name") VALUES ($1) ON CONFLICT ("name") DO NOTHING', [name])
  }

  const { rows } = await pool.query('SELECT count(*)::int AS total FROM "items"')
  if (rows[0].total === 0) {
    for (const item of seedItems) {
      await pool.query(
        `INSERT INTO "items" ("folio", "name", "category", "location", "description", "kind", "color", "image", "status", "foundAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'available', now() - ($9 || ' hours')::interval)`,
        [item.reference, item.name, item.category, item.location, item.description, item.kind, item.color, item.image, String(item.hoursAgo)],
      )
    }
  }

  // Los objetos de ejemplo ya están revisados por la administración
  await pool.query(`UPDATE "items" SET "reviewedAt" = "createdAt" WHERE "reviewedAt" IS NULL AND "reportId" IS NULL`)
  // Los objetos que se publicaron cuando el admin aprobaba antes de publicar ya fueron revisados
  await pool.query(`UPDATE "items" i SET "reviewedAt" = i."createdAt" FROM "reports" r
    WHERE i."reportId" = r."id" AND i."reviewedAt" IS NULL AND r."adminComment" IS NOT NULL`)
  // Reportes que quedaron esperando aprobación con el flujo anterior: se publican ya (el admin los revisa después)
  // (también los perdidos que se aprobaron antes y nunca llegaron al catálogo)
  const waiting = await pool.query(`SELECT * FROM "reports" r WHERE r."status" IN ('review', 'published') AND NOT EXISTS (SELECT 1 FROM "items" i WHERE i."reportId" = r."id")`)
  for (const report of waiting.rows) {
    await publishReportAsItem(report)
    if (report.status === 'published') await pool.query(`UPDATE "items" SET "reviewedAt" = now() WHERE "reportId" = $1`, [report.id])
  }
  await pool.query(`UPDATE "reports" SET "status" = 'published' WHERE "status" = 'review'`)

  // Mantiene los objetos de ejemplo con los lugares actuales (Edificio Y y alrededores)
  for (const item of seedItems) {
    await pool.query(
      'UPDATE "items" SET "location" = $2, "description" = $3 WHERE "folio" = $1 AND "reportId" IS NULL AND ("location" <> $2 OR "description" <> $3)',
      [item.reference, item.location, item.description],
    )
  }

  for (const account of demoAccounts) await createAccountIfMissing(account)
}

const kindImages: Record<string, string | null> = {
  credential: '/objetos/credencial.svg',
  usb: '/objetos/usb.svg',
  calculator: '/objetos/calculadora.svg',
  backpack: '/objetos/mochila.svg',
  headphones: '/objetos/audifonos.svg',
  keys: '/objetos/llaves.svg',
  other: null,
}

export function guessKind(name: string) {
  const text = name.toLowerCase()
  if (/credencial|identificaci|ine\b|tarjeta/.test(text)) return 'credential'
  if (/usb|memoria|pendrive/.test(text)) return 'usb'
  if (/calculadora/.test(text)) return 'calculator'
  if (/mochila|bolsa|maleta/.test(text)) return 'backpack'
  if (/aud[ií]fono|auricular|airpods/.test(text)) return 'headphones'
  if (/llave/.test(text)) return 'keys'
  return 'other'
}

// Publica un reporte en el catálogo de inmediato (perdido o encontrado)
export async function publishReportAsItem(report: { id: number; folio: string; type: string; name: string; category: string; location: string; description: string; image: string | null; createdAt?: Date }) {
  const kind = guessKind(report.name)
  const colors = ['sage', 'blue', 'gold', 'rose', 'violet', 'mint']
  await pool.query(
    `INSERT INTO "items" ("folio", "name", "category", "location", "description", "kind", "color", "image", "status", "reportId", "itemType", "foundAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'available', $9, $10, COALESCE($11, now())) ON CONFLICT ("folio") DO NOTHING`,
    [report.folio, report.name, report.category, report.location, report.description, kind, colors[report.id % colors.length], report.image || kindImages[kind], report.id, report.type === 'lost' ? 'lost' : 'found', report.createdAt ?? null],
  )
}

let setupPromise: Promise<void> | null = null

export function ensureDatabase() {
  if (!setupPromise) {
    setupPromise = (async () => {
      await pool.query(tablesSql)
      await seed()
    })().catch((error) => {
      setupPromise = null
      throw error
    })
  }
  return setupPromise
}
