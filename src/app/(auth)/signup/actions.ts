'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { track } from '@/lib/analytics'
import { authErrorMessage } from '@/lib/auth-errors'
import { LEAKED_PASSWORD, isLeakedPassword } from '@/lib/leaked-password'
import { LEGAL_VERSION } from '@/lib/legal'
import { signupSchema } from '@/lib/validators/signup'

export async function signUp(raw: unknown): Promise<{ error?: string }> {
  const parsed = signupSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form' }
  if (await isLeakedPassword(parsed.data.password)) return { error: LEAKED_PASSWORD }

  const origin = (await headers()).get('origin') ?? ''
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      captchaToken: parsed.data.captchaToken,
      emailRedirectTo: `${origin}/auth/callback`,
      // Which Terms + Privacy Policy version they agreed to, and when.
      data: { terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString() },
    },
  })
  if (error) return { error: authErrorMessage(error) }
  // For an address that already has an account, Supabase answers as if it
  // worked (so nobody can test who has signed up) with no identities.
  // Sent after the response, so timing doesn't give it away either.
  const newUserId = data.user?.identities?.length ? data.user.id : null
  if (newUserId) after(() => track('signed_up', newUserId, {}))
  // With email confirmation on (production's setting) they get a confirmation
  // email and the page says so; with it off they're signed in right away.
  if (data.session) redirect('/onboarding')
  return {}
}
