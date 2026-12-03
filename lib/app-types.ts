import type { FoundItem } from '@/lib/lost-found-data'

export type AppUser = {
  id: string
  name: string
  email: string
  username: string
  program: string | null
  role: 'student' | 'admin'
  accountType: 'student' | 'staff'
  status: 'active' | 'pending'
  termsAccepted: boolean
}

export type CatalogItem = FoundItem & { itemId: number; status: string; itemType: 'found' | 'lost'; isMine: boolean }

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
  dateValue: string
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
  key: string
  folio: string
  title: string
  status: string
  date: string
  category: string
  location: string
  description: string
  image: string | null
  foundAt: string | null
  reportedBy: string | null
  reportType: string | null
  claimant: string | null
  claimDetails: string | null
  claimFolio: string | null
  adminComment: string | null
}

export type PublishedItem = {
  id: number
  folio: string
  name: string
  category: string
  location: string
  description: string
  image: string | null
  kind: string
  status: string
  foundAt: string
  reportedBy: string | null
  itemType: 'found' | 'lost'
  reviewed: boolean
}

export type AdminUserRow = {
  id: string
  username: string
  name: string
  email: string
  program: string | null
  role: string
  status: string
  semester: number | null
  createdAt: string
  idStatus: string
  idNote: string | null
  idUploadedAt: string | null
  accountType: string
}

export type AdminData = {
  metrics: { pendingReports: number; openClaims: number; availableItems: number; returnedThisMonth: number; pendingAccounts: number; pendingIds: number }
  weekly: { label: string; total: number }[]
  weeklyTotal: number
  reports: AdminReport[]
  claims: AdminClaim[]
  archived: ArchivedCase[]
  published: PublishedItem[]
  users: AdminUserRow[]
}

export type AppData = {
  items: CatalogItem[]
  categories: { id: number; name: string }[]
  returnedCount: number
  records: StudentRecord[]
  notifications: AppNotification[]
  conversations: ConversationSummary[]
  admin: AdminData | null
}

export const reportStatusLabels: Record<string, string> = {
  review: 'En revisión',
  published: 'Publicado',
  rejected: 'Dado de baja',
}

export const claimStatusLabels: Record<string, string> = {
  review: 'En revisión',
  approved: 'Aprobada',
  rejected: 'Rechazada',
  delivered: 'Entregado',
}

export type ChatMessage = { id: number; body: string; author: string | null; mine: boolean; system: boolean; isAdmin: boolean; time: string }
export type ChatDetail = {
  id: number
  title: string
  kind: string
  status: string
  myRole: string | null
  claimStatus: string | null
  itemFolio: string | null
  members: string[]
  messages: ChatMessage[]
}


export type ConversationSummary = {
  id: number
  title: string
  kind: string
  status: string
  lastMessage: string
  lastAt: string
  unread: number
}
