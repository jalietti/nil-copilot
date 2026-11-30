'use client'

import { createContext, useContext, useState, useTransition } from 'react'
import { Button, Field, FieldError, inputClass } from '@/components/ui'
import { addContactEmail } from './actions'

// "Add email to draft" lives in the footer bar while the form lives in the
// "Who to email" section, so they share the open/closed state through context.
const AddEmailContext = createContext<{ adding: boolean; setAdding: (open: boolean) => void } | null>(
  null,
)

export function AddEmailProvider({ children }: { children: React.ReactNode }) {
  const [adding, setAdding] = useState(false)
  return <AddEmailContext.Provider value={{ adding, setAdding }}>{children}</AddEmailContext.Provider>
}

export function useAddEmail() {
  const ctx = useContext(AddEmailContext)
  if (!ctx) throw new Error('useAddEmail must be used inside AddEmailProvider')
  return ctx
}

export function AddEmailForm({ matchId, brandDomain }: { matchId: string; brandDomain: string }) {
  const { adding, setAdding } = useAddEmail()
  const [pending, startTransition] = useTransition()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!adding) return null

  function save(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await addContactEmail(matchId, email)
      if (result.error) setError(result.error)
      else setAdding(false)
    })
  }

  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-2">
      <Field label="Contact email" hint="Only you see this.">
        <input
          type="email"
          required
          autoFocus
          placeholder={`partnerships@${brandDomain}`}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </Field>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex gap-2">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? 'Checking…' : 'Save'}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
