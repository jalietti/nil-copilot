import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthShell } from '@/components/auth-shell'
import { ContactEmail } from '@/components/legal-page'
import { SignOutButton } from '@/components/sign-out-button'
import { hasAgreedToTerms } from '@/lib/legal'
import { createClient } from '@/lib/supabase/server'
import { AgreeForm } from './agree-form'

export const metadata: Metadata = { title: 'Updated terms · Rookie Pitch' }

// Where signed-in pages send anyone who hasn't agreed to the current Terms and
// Privacy Policy. Both documents promise this step.
export default async function AgreePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  if (hasAgreedToTerms(user)) redirect('/dashboard')

  return (
    <AuthShell
      title="Our terms changed"
      subtitle="Rookie Pitch (NIL Copilot until December 2026) updated its Terms and Privacy Policy. They now say more about who handles your data and how the AI works."
    >
      <AgreeForm />
      <SignOutButton className="inline-flex min-h-11 items-center self-start text-[15px] text-muted underline underline-offset-4" />
      <p className="text-sm leading-relaxed text-muted">
        Don’t agree? You can sign out, or email <ContactEmail /> and we’ll delete your account and data.
      </p>
    </AuthShell>
  )
}
