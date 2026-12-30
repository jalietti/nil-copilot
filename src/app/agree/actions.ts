'use server'

import { redirect } from 'next/navigation'
import { LEGAL_VERSION } from '@/lib/legal'
import { createClient } from '@/lib/supabase/server'
import { saveFailed } from '@/lib/action-errors'

export async function agreeToTerms(agreed: unknown): Promise<{ error: string }> {
  if (agreed !== true) return { error: 'Agree to the Terms and Privacy Policy to continue' }
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({
    data: { terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString() },
  })
  if (error) return { error: saveFailed(error, 'agree-to-terms') }
  redirect('/dashboard')
}
