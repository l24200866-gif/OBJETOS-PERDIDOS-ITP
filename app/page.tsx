import { redirect } from 'next/navigation'
import { LostFoundApp } from '@/components/lost-found-app'
import { getCurrentUser } from '@/app/actions'
import { loadAppData } from '@/lib/app-data'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in')

  const data = await loadAppData(user)
  return <LostFoundApp user={user} data={data} />
}
