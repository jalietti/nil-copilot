'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { buttonClass } from '@/components/ui'
import { MailIcon } from '@/components/icons'
import { generateFollowUpDraft, setDealStatus } from '../deals/[id]/actions'

// "Did you hear back?" — shown for deals sent ~5+ days ago with no reply
// logged. The app can't see the athlete's inbox, so it just asks.
export function FollowUpPrompt({ dealId, brandName }: { dealId: string; brandName: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function run(action: () => Promise<{ error?: string }>) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result?.error) setError(result.error)
    })
  }

  return (
    <li className="flex flex-wrap items-center gap-x-7 gap-y-3 py-1">
      <MailIcon aria-hidden="true" className="shrink-0 text-muted" />
      <div className="flex min-w-[240px] flex-1 flex-col gap-0.5">
        <p>
          <strong className="font-semibold text-ink">Did {brandName} reply?</strong>{' '}
          <span className="text-muted">
            It&apos;s been a few days since you emailed {brandName}. No answer yet? One short follow-up is the
            move.
          </span>
        </p>
        {error && <p className="text-[13px] font-medium text-warn">{error}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <Link
          href={`/deals/${dealId}#reply`}
          className={buttonClass({
            variant: 'secondary',
            size: 'sm',
            className: 'min-h-11',
          })}
        >
          They replied
        </Link>
        <button
          type="button"
          onClick={() => run(() => generateFollowUpDraft(dealId))}
          disabled={pending}
          className={buttonClass({ variant: 'text' })}
        >
          {pending ? 'Drafting…' : 'Draft a follow-up'}
        </button>
        <button
          type="button"
          onClick={() => run(() => setDealStatus(dealId, 'dead'))}
          disabled={pending}
          className={buttonClass({ variant: 'text' })}
        >
          I&apos;m done with this one
        </button>
      </div>
    </li>
  )
}
