'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ResendConfirmation } from '@/components/resend-confirmation'
import { AuthShell, authInputClass } from '@/components/auth-shell'
import { Button, Field, Notice } from '@/components/ui'
import { ArrowRightIcon } from '@/components/icons'
import { MINIMUM_AGE } from '@/lib/legal'
import { signUpWithInvite } from './actions'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error } = await signUpWithInvite({ email, password, inviteCode, acceptedTerms })
    if (error) {
      setError(error)
      setLoading(false)
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <AuthShell title="Check your email">
        <p className="text-[15px] leading-relaxed text-muted">
          We sent a confirmation link to <strong className="text-ink">{email}</strong>. Click it to finish
          signing up.
        </p>
        <p className="text-[15px] leading-relaxed text-muted">
          It can take a few minutes. Didn&apos;t get it, or the link didn&apos;t work?
        </p>
        <ResendConfirmation email={email} />
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Join the pilot" subtitle="You'll need the invite code from whoever brought you in.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Invite code">
          <input
            required
            autoComplete="off"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            className={`${authInputClass} uppercase`}
          />
        </Field>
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
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInputClass}
          />
        </Field>
        <label className="flex items-start gap-3 border-t border-line-soft pt-4 text-sm leading-relaxed text-muted">
          <input
            type="checkbox"
            required
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-accent"
          />
          <span>
            I’m {MINIMUM_AGE} or older and agree to the{' '}
            <Link href="/terms" target="_blank" className="font-semibold text-accent-text">
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/privacy" target="_blank" className="font-semibold text-accent-text">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={loading} className="w-full">
          {loading ? 'Creating…' : 'Sign up'}
          {!loading && <ArrowRightIcon size={18} />}
        </Button>
      </form>
      <p className="flex flex-wrap items-center gap-x-2 border-t border-line-soft pt-2 text-[15px] text-muted">
        Already have an account?{' '}
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-semibold text-accent-text underline underline-offset-4"
        >
          Log in
        </Link>
      </p>
    </AuthShell>
  )
}
