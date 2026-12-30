'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Button, Notice } from '@/components/ui'
import { MINIMUM_AGE } from '@/lib/legal'
import { agreeToTerms } from './actions'

export function AgreeForm() {
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const result = await agreeToTerms(agreed)
      setError(result?.error ?? null)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex items-start gap-3 text-[15px] leading-relaxed text-muted">
        <input
          type="checkbox"
          required
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-accent"
        />
        <span>
          I’m {MINIMUM_AGE} or older and agree to the{' '}
          <Link href="/terms" target="_blank" className="font-semibold text-accent-text underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" target="_blank" className="font-semibold text-accent-text underline">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? 'Saving…' : 'Continue'}
      </Button>
    </form>
  )
}
