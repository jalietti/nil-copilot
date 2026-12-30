'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CodeInput } from '@/components/code-input'
import { Button, Field, Notice, inputClass } from '@/components/ui'
import { codeErrorMessage } from '@/lib/auth-errors'
import { createClient } from '@/lib/supabase/client'

interface Setup {
  factorId: string
  qrCode: string
  key: string
}

const TRY_AGAIN = 'That didn’t go through. Give it a minute and try again.'

export function TwoStepLogin({ enabled }: { enabled: boolean }) {
  const router = useRouter()
  const [setup, setSetup] = useState<Setup | null>(null)
  const [code, setCode] = useState('')
  const [confirmingOff, setConfirmingOff] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Every step: clear the last error, block double clicks, show what failed.
  async function run(step: () => Promise<string | null>) {
    setError(null)
    setBusy(true)
    setError(await step().catch(() => TRY_AGAIN))
    setBusy(false)
  }

  const start = () =>
    run(async () => {
      const { mfa } = createClient().auth
      // A setup abandoned halfway would block a new one.
      const { data: existing } = await mfa.listFactors()
      for (const factor of existing?.all ?? []) {
        if (factor.status === 'unverified') await mfa.unenroll({ factorId: factor.id })
      }
      const { data, error } = await mfa.enroll({
        factorType: 'totp',
        issuer: 'Rookie Pitch',
        friendlyName: 'Authenticator app',
      })
      if (error) return TRY_AGAIN
      setSetup({ factorId: data.id, qrCode: data.totp.qr_code, key: data.totp.secret })
      return null
    })

  const finish = () =>
    run(async () => {
      const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId: setup!.factorId, code })
      setCode('')
      if (error) return codeErrorMessage(error)
      setSetup(null)
      router.refresh()
      return null
    })

  const turnOff = () =>
    run(async () => {
      const { auth } = createClient()
      const { data, error: listError } = await auth.mfa.listFactors()
      if (listError) return TRY_AGAIN
      for (const factor of data.all) {
        const { error } = await auth.mfa.unenroll({ factorId: factor.id })
        if (error) return TRY_AGAIN
      }
      setConfirmingOff(false)
      router.refresh()
      return null
    })

  return (
    <section className="flex max-w-[560px] flex-col gap-5 border-t border-ink pt-6">
      <div className="flex flex-col gap-2">
        <h2 className="display text-[32px]">Two-step login</h2>
        <p className="body-serif text-[20px] leading-snug text-muted">
          {enabled
            ? 'On. Logging in takes your password and a code from your authenticator app.'
            : 'Add a code from your phone to your password, so a stolen password isn’t enough to see your deals.'}
        </p>
      </div>

      {!enabled && !setup && (
        <Button variant="secondary" onClick={start} disabled={busy} className="w-full sm:w-fit">
          {busy ? 'Starting…' : 'Turn on two-step login'}
        </Button>
      )}

      {!enabled && setup && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            finish()
          }}
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
            <p>
              <strong>1. Add Rookie Pitch to an authenticator app.</strong> Google Authenticator, 1Password and
              Apple Passwords all work. Scan this, or type in the setup key.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- an inline data: image, nothing to optimize */}
            <img
              src={setup.qrCode}
              alt="QR code for your authenticator app. The setup key below does the same thing."
              width={184}
              height={184}
              className="rounded-[10px] bg-white p-2"
            />
          </div>
          <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
            <p>
              <strong>2. Save your setup key.</strong> It’s the way back in if you lose your phone, and we
              can’t show it again. Keep it somewhere private that isn’t only on this phone.
            </p>
            <code className="rounded-[10px] bg-surface-2 p-3 font-mono text-[15px] break-all select-all">
              {setup.key}
            </code>
          </div>
          <Field label="3. Enter the six-digit code from the app">
            <CodeInput value={code} onChange={setCode} className={inputClass} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" disabled={busy || code.length !== 6}>
              {busy ? 'Checking…' : 'Turn it on'}
            </Button>
            <Button variant="text" onClick={() => setSetup(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {enabled && !confirmingOff && (
        <Button variant="secondary" onClick={() => setConfirmingOff(true)} className="w-full sm:w-fit">
          Turn off two-step login
        </Button>
      )}
      {enabled && confirmingOff && (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] leading-relaxed">Turn it off? Your password alone will open your account.</p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={turnOff} disabled={busy}>
              {busy ? 'Turning off…' : 'Yes, turn it off'}
            </Button>
            <Button variant="text" onClick={() => setConfirmingOff(false)} disabled={busy}>
              Keep it on
            </Button>
          </div>
        </div>
      )}
      {error && !setup && <Notice tone="error">{error}</Notice>}
    </section>
  )
}
