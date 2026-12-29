'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { track } from '@/lib/analytics'
import { authErrorMessage } from '@/lib/auth-errors'
import { LEGAL_VERSION } from '@/lib/legal'
import { signupSchema } from '@/lib/validators/signup'

export async function signUp(raw: unknown): Promise<{ error?: string }> {
  const parsed = signupSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form' }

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
  if (data.user?.identities?.length) await track('signed_up', data.user.id, {})
  // With email confirmation on (production's setting) they get a confirmation
  // email and the page says so; with it off they're signed in right away.
  if (data.session) redirect('/onboarding')
  return {}
}
