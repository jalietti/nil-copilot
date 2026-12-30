'use client'

import { useState, useTransition } from 'react'
import { Button, Field, Notice } from '@/components/ui'
import { authInputClass } from '@/components/auth-shell'
import { ArrowRightIcon } from '@/components/icons'
import { setNewPassword } from './actions'

export function ResetPasswordForm() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError('Those passwords don’t match. Type them both again.')
      return
    }
    startSaving(async () => {
      const result = await setNewPassword(password)
      setError(result?.error ?? null)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Field label="New password">
        <input
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={authInputClass}
        />
      </Field>
      <Field label="Confirm new password">
        <input
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={authInputClass}
        />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" size="lg" disabled={saving} className="w-full">
        {saving ? 'Saving…' : 'Save new password'}
        {!saving && <ArrowRightIcon size={18} />}
      </Button>
    </form>
  )
}
