import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthShell } from '@/components/auth-shell'
import { ContactEmail } from '@/components/legal-page'
import { SignOutButton } from '@/components/sign-out-button'
import { safeNextPath } from '@/lib/safe-next-path'
import { needsSecondStep } from '@/lib/second-step'
import { createClient } from '@/lib/supabase/server'
import { VerifyForm } from './verify-form'

export const metadata: Metadata = { title: 'Enter your code · NIL Copilot' }

// The second login step. src/lib/supabase/session.ts sends people here from
// every signed-in page until they've entered a code.
export default async function VerifyPage({ searchParams }: PageProps<'/verify'>) {
  const { next } = await searchParams
  const destination = typeof next === 'string' ? safeNextPath(next) : '/dashboard'

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data } = await supabase.auth.getSession()
  if (!needsSecondStep(user, data.session?.access_token)) redirect(destination)

  return (
    <AuthShell title="Enter your code" subtitle="Open your authenticator app and type the six digits for NIL Copilot.">
      <VerifyForm next={destination} />
      <p className="text-sm leading-relaxed text-muted">
        New phone? Add NIL Copilot to an authenticator app with the setup key you saved, and it will show your
        codes again. No key either? Email <ContactEmail /> from the address on your account.
      </p>
      <SignOutButton className="inline-flex min-h-11 items-center self-start text-[15px] text-muted underline underline-offset-4" />
    </AuthShell>
  )
}
