'use server'

import { redirect } from 'next/navigation'
import { authErrorMessage } from '@/lib/auth-errors'
import { LEAKED_PASSWORD, isLeakedPassword } from '@/lib/leaked-password'
import { createClient } from '@/lib/supabase/server'
import { passwordSchema } from '@/lib/validators/signup'

export async function setNewPassword(raw: unknown): Promise<{ error: string }> {
  const parsed = passwordSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your password' }
  if (await isLeakedPassword(parsed.data)) return { error: LEAKED_PASSWORD }

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password: parsed.data })
  if (error) return { error: authErrorMessage(error) }
  redirect('/dashboard')
}
