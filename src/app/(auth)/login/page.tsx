'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ResendConfirmation } from '@/components/resend-confirmation'
import { AuthShell, authInputClass } from '@/components/auth-shell'
import { useCaptcha } from '@/components/captcha'
import { authErrorMessage } from '@/lib/auth-errors'
import { Button, Field, Notice } from '@/components/ui'
import { ArrowRightIcon } from '@/components/icons'

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}

function LoginForm() {
  const router = useRouter()
  // Set by /auth/callback when a confirmation or reset link didn't work.
  const params = useSearchParams()
  const linkFailed = params.get('error') === 'auth'
  const deleted = params.get('deleted') === '1'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // Unconfirmed account: offer a fresh confirmation email.
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const { captcha, captchaToken, waiting, reset } = useCaptcha()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    })
    if (error) {
      const unconfirmed = error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message)
      setNeedsConfirmation(unconfirmed)
      setError(unconfirmed ? 'Confirm your email first — use the link we sent you.' : authErrorMessage(error))
      setLoading(false)
      reset()
      return
    }
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see what needs you today.">
      {deleted && <Notice>Your account and your data have been deleted.</Notice>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Email">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={authInputClass}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInputClass}
          />
        </Field>
        <Link
          href="/forgot-password"
          className="-mt-3 inline-flex min-h-11 items-center self-end text-sm font-medium text-accent-text underline underline-offset-4"
        >
          Forgot password?
        </Link>
        {error && <Notice tone="error">{error}</Notice>}
        {!error && linkFailed && (
          <Notice>
            That email link couldn&apos;t sign you in — it may have expired, or been opened in a different
            browser than the one you signed up in. If you were confirming your email, it&apos;s probably
            confirmed already: try logging in. Otherwise, resend it below.
          </Notice>
        )}
        {(needsConfirmation || linkFailed) && <ResendConfirmation email={email} />}
        {captcha}
        <Button type="submit" size="lg" disabled={loading || waiting} className="w-full">
          {loading ? 'Logging in…' : 'Log in'}
          {!loading && <ArrowRightIcon size={18} />}
        </Button>
      </form>
      <p className="flex flex-wrap items-center gap-x-2 border-t border-line-soft pt-2 text-[15px] text-muted">
        New here?{' '}
        <Link
          href="/signup"
          className="inline-flex min-h-11 items-center font-semibold text-accent-text underline underline-offset-4"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  )
}
