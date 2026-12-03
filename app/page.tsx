import { redirect } from 'next/navigation'
import { LostFoundApp } from '@/components/lost-found-app'
import { IdUploadView } from '@/components/id-upload-view'
import { getCurrentUser } from '@/app/actions'
import { getIdDocumentStatus, loadAppData } from '@/lib/app-data'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in')

  // Los estudiantes deben subir su credencial institucional antes de usar la plataforma
  if (user.role !== 'admin') {
    const idDocument = await getIdDocumentStatus(user.id)
    if (idDocument.status === 'missing' || idDocument.status === 'rejected') {
      return <IdUploadView userName={user.name} rejectedNote={idDocument.status === 'rejected' ? idDocument.note : null} />
    }
  }

  const data = await loadAppData(user)
  return <LostFoundApp user={user} data={data} />
}
