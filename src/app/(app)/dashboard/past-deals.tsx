'use client'

import { useId, useState, type ReactNode } from 'react'
import { buttonClass } from '@/components/ui'

// Past deals stay out of the way until asked for. The rows are rendered on the
// server and passed in as children; this only owns the open/closed state.
export function PastDeals({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div className="mt-5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={buttonClass({ variant: 'text' })}
      >
        {open ? `Hide past deals (${count})` : `Show past deals (${count})`}
      </button>
      <div id={panelId} hidden={!open} className="mt-2">
        {children}
      </div>
    </div>
  )
}
