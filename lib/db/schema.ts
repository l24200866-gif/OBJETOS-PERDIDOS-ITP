import { boolean, date, integer, pgTable, primaryKey, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  username: text('username').unique(),
  displayUsername: text('displayUsername'),
  program: text('program'),
  role: text('role').notNull().default('student'),
  status: text('status').notNull().default('active'),
  accountType: text('accountType').notNull().default('student'),
  termsAcceptedAt: timestamp('termsAcceptedAt', { withTimezone: true }),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

// Tablas del sistema de objetos perdidos.
// Se crean automáticamente desde lib/db/setup.ts la primera vez que abre la app.

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
})

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  folio: text('folio').notNull().unique(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  date: date('date').notNull(),
  description: text('description').notNull(),
  location: text('location').notNull(),
  image: text('image'),
  status: text('status').notNull().default('review'),
  adminComment: text('adminComment'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
})

export const items = pgTable('items', {
  id: serial('id').primaryKey(),
  folio: text('folio').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  location: text('location').notNull(),
  description: text('description').notNull(),
  kind: text('kind').notNull().default('other'),
  color: text('color').notNull().default('blue'),
  image: text('image'),
  status: text('status').notNull().default('available'),
  reportId: integer('reportId').references(() => reports.id, { onDelete: 'set null' }),
  adminNote: text('adminNote'),
  itemType: text('itemType').notNull().default('found'),
  reviewedAt: timestamp('reviewedAt', { withTimezone: true }),
  foundAt: timestamp('foundAt', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull().defaultNow(),
})

export const claims = pgTable('claims', {
  id: serial('id').primaryKey(),
  folio: text('folio').notNull().unique(),
  itemId: integer('itemId').notNull().references(() => items.id, { onDelete: 'cascade' }),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  details: text('details').notNull(),
  status: text('status').notNull().default('review'),
  adminComment: text('adminComment'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull().defaultNow(),
})

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
})

// Credencial institucional que sube cada estudiante (solo la ve el administrador)
export const idDocuments = pgTable('id_documents', {
  userId: text('userId').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  image: text('image').notNull(),
  status: text('status').notNull().default('uploaded'),
  adminNote: text('adminNote'),
  uploadedAt: timestamp('uploadedAt', { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp('reviewedAt', { withTimezone: true }),
})

// Mensajes entre estudiantes y administración para coordinar entregas
export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  kind: text('kind').notNull().default('support'),
  title: text('title').notNull(),
  itemId: integer('itemId').references(() => items.id, { onDelete: 'set null' }),
  claimId: integer('claimId').unique().references(() => claims.id, { onDelete: 'cascade' }),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updatedAt', { withTimezone: true }).notNull().defaultNow(),
})

export const conversationMembers = pgTable('conversation_members', {
  conversationId: integer('conversationId').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  role: text('role').notNull().default('student'),
  lastReadAt: timestamp('lastReadAt', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.conversationId, table.userId] })])

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversationId').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  userId: text('userId').references(() => user.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  createdAt: timestamp('createdAt', { withTimezone: true }).notNull().defaultNow(),
})
