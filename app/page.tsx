import { redirect } from 'next/navigation'
import { LostFoundApp } from '@/components/lost-found-app'
import { IdUploadView, PendingReviewView, TermsGateView } from '@/components/id-upload-view'
import { getCurrentUser } from '@/app/actions'
import { getIdDocumentStatus, loadAppData } from '@/lib/app-data'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in')

  if (user.role !== 'admin') {
    // 1. Aceptar los términos y condiciones
    if (!user.termsAccepted) return <TermsGateView userName={user.name} />

    // 2. Subir credencial (estudiantes) o documento que acredite el puesto (personal)
    const idDocument = await getIdDocumentStatus(user.id)
    if (idDocument.status === 'missing' || idDocument.status === 'rejected') {
      return <IdUploadView userName={user.name} accountType={user.accountType} rejectedNote={idDocument.status === 'rejected' ? idDocument.note : null} />
    }

    // 3. Cuentas de personal o de estudiantes fuera de semestre: esperan la aprobación del administrador
    if (user.status === 'pending') return <PendingReviewView userName={user.name} accountType={user.accountType} />
  }

  const data = await loadAppData(user)
  return <LostFoundApp user={user} data={data} />
}
