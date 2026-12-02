import type { FoundItem } from '@/lib/lost-found-data'

export type AppUser = {
  id: string
  name: string
  email: string
  username: string
  program: string | null
  role: 'student' | 'admin'
}

export type CatalogItem = FoundItem & { itemId: number; status: string }

export type StudentRecord = {
  reference: string
  title: string
  kind: 'Reporte' | 'Solicitud'
  status: string
  date: string
  comment: string | null
}

export type AppNotification = {
  id: number
  title: string
  message: string
  read: boolean
  time: string
}

export type AdminReport = {
  id: number
  folio: string
  type: 'lost' | 'found'
  name: string
  category: string
  date: string
  description: string
  location: string
  image: string | null
  status: string
  student: string
  username: string
  createdAt: string
}

export type AdminClaim = {
  id: number
  folio: string
  item: string
  itemFolio: string
  student: string
  username: string
  details: string
  status: string
  date: string
}

export type ArchivedCase = {
  folio: string
  title: string
  status: string
  date: string
}

export type AdminUserRow = {
  id: string
  username: string
  name: string
  program: string | null
  role: string
}

export type AdminData = {
  metrics: { pendingReports: number; openClaims: number; availableItems: number; returnedThisMonth: number }
  weekly: { label: string; total: number }[]
  weeklyTotal: number
  reports: AdminReport[]
  claims: AdminClaim[]
  archived: ArchivedCase[]
  users: AdminUserRow[]
}

export type AppData = {
  items: CatalogItem[]
  categories: { id: number; name: string }[]
  returnedCount: number
  records: StudentRecord[]
  notifications: AppNotification[]
  admin: AdminData | null
}

export const reportStatusLabels: Record<string, string> = {
  review: 'En revisión',
  published: 'Publicado',
  rejected: 'Rechazado',
}

export const claimStatusLabels: Record<string, string> = {
  review: 'En revisión',
  approved: 'Aprobada',
  rejected: 'Rechazada',
  delivered: 'Entregado',
}
