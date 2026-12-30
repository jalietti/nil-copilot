'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { isAuthSessionMissingError } from '@supabase/supabase-js'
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
    // No authenticator means it was removed (support does this for a lost
    // phone), so there's no code to check: carry on. The server decides anyway.
    const problem =
      listError ?? (factor ? (await mfa.challengeAndVerify({ factorId: factor.id, code })).error : null)
    if (isAuthSessionMissingError(problem)) {
      router.push('/login')
      return
    }
    if (problem) {
      setError(codeErrorMessage(problem))
      setCode('')
      setChecking(false)
      return
    }
    // A full load, not router.push: the router remembers that `next` led back
    // here and would go round in circles.
    window.location.assign(next)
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
