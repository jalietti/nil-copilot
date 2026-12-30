'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authInputClass } from '@/components/auth-shell'
import { CodeInput } from '@/components/code-input'
import { ArrowRightIcon } from '@/components/icons'
import { Button, Field, Notice } from '@/components/ui'
import { codeErrorMessage } from '@/lib/auth-errors'
import { createClient } from '@/lib/supabase/client'

export function VerifyForm({ next }: { next: string }) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setChecking(true)
    const { mfa } = createClient().auth
    const { data: factors, error: listError } = await mfa.listFactors()
    const factor = factors?.totp[0]
    const problem = factor
      ? (await mfa.challengeAndVerify({ factorId: factor.id, code })).error
      : (listError ?? new Error('No authenticator on this account'))
    if (problem) {
      setError(codeErrorMessage(problem))
      setCode('')
      setChecking(false)
      return
    }
    router.push(next)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Field label="Six-digit code">
        <CodeInput value={code} onChange={setCode} className={authInputClass} autoFocus />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" size="lg" disabled={checking || code.length !== 6} className="w-full">
        {checking ? 'Checking…' : 'Continue'}
        {!checking && <ArrowRightIcon size={18} />}
      </Button>
    </form>
  )
}
