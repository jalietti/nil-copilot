'use client'

import { useState, useTransition } from 'react'
import { deleteAccount } from './actions'
import { AlertIcon } from '@/components/icons'
import { Field, Notice, inputClass } from '@/components/ui'

export function DeleteAccount() {
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await deleteAccount(confirmation)
      if (result?.error) setError(result.error)
    })
  }

  return (
    <section className="flex flex-col gap-5 border-t-[3px] border-warn bg-warn-soft px-5 py-6 sm:px-8 md:mb-8">
      <div className="flex max-w-[560px] flex-col gap-2">
        <h2 className="display flex items-center gap-2.5 text-[32px] text-warn">
          <AlertIcon size={26} className="shrink-0" />
          Delete your account
        </h2>
        <p className="text-[15px] leading-relaxed text-ink">
          Permanently deletes your account and everything listed above. This can&apos;t be undone. Anonymous
          brand-level facts (like &ldquo;this brand has replied to someone&rdquo;) aren&apos;t linked to you
          and stay.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="flex max-w-[560px] flex-col gap-5">
        <Field label="Type DELETE to confirm">
          <input
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
            className={inputClass}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <button
          type="submit"
          disabled={pending || confirmation.trim() !== 'DELETE'}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-warn bg-transparent px-[18px] text-[15px] font-semibold text-warn transition-colors hover:bg-warn hover:text-surface disabled:cursor-not-allowed disabled:opacity-50 sm:w-fit"
        >
          {pending ? 'Deleting…' : 'Delete my account'}
        </button>
      </form>
    </section>
  )
}
