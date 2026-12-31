'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui'
import { useAddEmail } from './add-email'
import { ArrowRightIcon } from '@/components/icons'
import { dismissMatch, startDeal } from './actions'

const SHIMMER = 'bg-[linear-gradient(90deg,var(--surface-2)_0%,var(--line-soft)_50%,var(--surface-2)_100%)] bg-[length:200%_100%] animate-shimmer'

// The report's footer. On phones it is a frosted bar pinned above the app tab
// bar (offset by the shared --tabbar-h, which includes the bottom inset); from
// md up it is the last row of the report sheet.
export function MatchActions({
  matchId,
  hasContactEmail,
  canOpenDeal,
  searchFocus,
  nextMatchId,
}: {
  matchId: string
  hasContactEmail: boolean
  canOpenDeal: boolean
  searchFocus: string | null
  // The match to show after this one is dismissed; null when none is left.
  nextMatchId: string | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [drafting, startDraft] = useTransition()
  const { adding, setAdding } = useAddEmail()

  // Dismissing removes ?match=<this id>, so replace the URL: the next match on
  // desktop (where a report sits beside the list), the list on phones.
  function dismiss() {
    startTransition(async () => {
      await dismissMatch(matchId)
      const desktop = window.matchMedia('(min-width: 1280px)').matches
      router.replace(desktop && nextMatchId ? `/brands?match=${nextMatchId}` : '/brands', {
        scroll: false,
      })
    })
  }

  return (
    <footer className="fixed inset-x-0 bottom-[var(--tabbar-h)] z-20 flex items-center gap-3 border-t border-line-soft/70 bg-bg/85 px-5 py-3 backdrop-blur-xl backdrop-saturate-150 sm:px-8 md:static md:flex-wrap md:justify-between md:gap-5 md:border-line-soft md:bg-surface-2 md:px-9 md:py-5 md:backdrop-blur-none">
      {searchFocus && (
        <p className="hidden text-[13px] text-subtle md:block">
          Found by your search for <em className="serif text-base text-ink">{searchFocus}</em>
        </p>
      )}
      <div className="flex flex-1 items-center gap-3 md:ml-auto md:flex-none md:gap-6">
        <Button variant="text" className="px-1.5" disabled={pending || drafting} onClick={dismiss}>
          Not for me
        </Button>
        {hasContactEmail ? (
          <Button
            size="lg"
            className="flex-1 md:flex-none"
            disabled={pending || drafting}
            onClick={() => startDraft(() => startDeal(matchId).then(() => undefined))}
          >
            {canOpenDeal ? 'Open deal' : drafting ? 'Writing your draft…' : 'Draft outreach'}
            {!drafting && <ArrowRightIcon size={18} />}
          </Button>
        ) : (
          <Button
            size="lg"
            className="flex-1 md:flex-none"
            disabled={pending || adding}
            onClick={() => setAdding(true)}
          >
            Add email to draft
          </Button>
        )}
      </div>
    </footer>
  )
}

// Rendered in the list while a run is in flight, after the real rows.
export function MatchRowSkeleton() {
  return (
    <li aria-hidden="true" className="flex items-center gap-3.5 border-b border-line-soft px-3.5 py-4">
      <span className={`h-5 w-7 shrink-0 rounded ${SHIMMER}`} />
      <span className={`size-10 shrink-0 rounded-[9px] ${SHIMMER}`} />
      <div className="flex flex-1 flex-col gap-2">
        <span className={`h-3.5 w-3/5 rounded ${SHIMMER}`} />
        <span className={`h-2.5 w-2/5 rounded ${SHIMMER}`} />
      </div>
    </li>
  )
}
