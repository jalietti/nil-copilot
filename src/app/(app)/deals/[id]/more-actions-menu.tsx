'use client'

import { useEffect, useRef, useState } from 'react'
import { MoreIcon } from '@/components/icons'
import type { DealStatus } from '@/lib/supabase/types'
import { setDealStatus } from './actions'
import type { RunAction } from './deal-types'

const MENU_ITEM =
  'flex h-11 w-full items-center rounded-[10px] px-3 text-left text-[15px] font-medium text-ink hover:bg-surface-2 disabled:opacity-50'

export function MoreActionsMenu({
  dealId,
  dealStatus,
  pending,
  run,
}: {
  dealId: string
  dealStatus: DealStatus
  pending: boolean
  run: RunAction
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const canAgreeOrKill = !['agreed', 'closed', 'dead'].includes(dealStatus)
  const canClose = dealStatus === 'agreed'
  if (!canAgreeOrKill && !canClose) return null

  function choose(status: 'agreed' | 'closed' | 'dead') {
    setOpen(false)
    triggerRef.current?.focus()
    run(() => setDealStatus(dealId, status))
  }

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label="More actions"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 shrink-0 place-items-center rounded-[10px] text-muted hover:bg-surface-2 hover:text-ink"
      >
        <MoreIcon />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-56 rounded-xl border border-line-soft bg-surface p-1.5 shadow-lg">
          {canAgreeOrKill && (
            <button
              type="button"
              disabled={pending}
              onClick={() => choose('agreed')}
              className={MENU_ITEM}
            >
              We agreed on a deal
            </button>
          )}
          {canClose && (
            <button
              type="button"
              disabled={pending}
              onClick={() => choose('closed')}
              className={MENU_ITEM}
            >
              Mark as closed
            </button>
          )}
          {canAgreeOrKill && (
            <button
              type="button"
              disabled={pending}
              onClick={() => choose('dead')}
              className={`${MENU_ITEM} text-warn`}
            >
              This one&apos;s dead
            </button>
          )}
        </div>
      )}
    </div>
  )
}
