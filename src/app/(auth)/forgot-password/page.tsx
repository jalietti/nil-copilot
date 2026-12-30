'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { AuthShell, authInputClass } from '@/components/auth-shell'
import { useCaptcha } from '@/components/captcha'
import { CAPTCHA_FAILED } from '@/lib/auth-errors'
import { Button, Field, Notice } from '@/components/ui'
import { ArrowLeftIcon, ArrowRightIcon } from '@/components/icons'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const { captcha, captchaToken, waiting, reset } = useCaptcha()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/auth/callback?next=/reset-password`,
      captchaToken,
    })
    setLoading(false)
    // Same message whether or not the account exists, so this can't be used
    // to find out who has signed up. Only rate limits and the bot check, which
    // come before any lookup, surface as errors.
    if (error?.code === 'captcha_failed') {
      setError(CAPTCHA_FAILED)
      reset()
      return
    }
    if (error && error.status === 429) {
      setError('That’s a lot of requests in a row. Check your inbox and spam folder, then ask again in a few minutes.')
      reset()
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <AuthShell title="Check your email">
        <p className="text-[15px] leading-relaxed text-muted">
          If there&apos;s an account for <strong className="text-ink">{email}</strong>, we sent a link to
          reset your password. It can take a few minutes to arrive.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent-text underline underline-offset-4"
        >
          <ArrowLeftIcon size={16} aria-hidden />
          Back to log in
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email you signed up with and we'll send you a reset link."
    >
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
        {captcha}
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={loading || waiting} className="w-full">
          {loading ? 'Sending…' : 'Send reset link'}
          {!loading && <ArrowRightIcon size={18} />}
        </Button>
      </form>
      <Link
        href="/login"
        className="inline-flex min-h-11 items-center gap-2 border-t border-line-soft pt-2 text-[15px] text-muted"
      >
        <ArrowLeftIcon size={16} aria-hidden />
        Back to <span className="font-semibold text-accent-text">log in</span>
      </Link>
    </AuthShell>
  )
}
