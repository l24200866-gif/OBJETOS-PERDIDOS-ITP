import { ResetPasswordView } from '@/components/reset-password-view'

export const dynamic = 'force-dynamic'

export default async function RestablecerPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const params = await searchParams
  return <ResetPasswordView token={params.token ?? null} invalid={Boolean(params.error) || !params.token} />
}
