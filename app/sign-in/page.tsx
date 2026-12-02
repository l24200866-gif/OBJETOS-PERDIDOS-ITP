import { AccessView } from '@/components/access-view'
import { auth } from '@/lib/auth'
import { ensureDatabase } from '@/lib/db/setup'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function SignInPage() {
  await ensureDatabase()
  const session = await auth.api.getSession({ headers: await headers() })
  if (session?.user) redirect('/')

  return <AccessView />
}
