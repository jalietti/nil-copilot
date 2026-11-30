'use client'

import { useState } from 'react'
import Link from 'next/link'
import { buildMailtoUrl } from '@/lib/mailto'
import type { DraftKind } from '@/lib/draft-kind'
import type { Message } from '@/lib/supabase/types'
import { Button, Notice, buttonClass } from '@/components/ui'
import { MailIcon, RefreshIcon } from '@/components/icons'
import { markSent, recordMailtoClick, regenerateDraft, saveDraftEdits } from './actions'
import type { RunAction } from './deal-types'

const DRAFT_TITLES: Record<DraftKind, string> = {
  outreach: 'Your outreach',
  counter: 'Your counter',
  follow_up: 'Your follow-up',
}

const UNDERLINE_FIELD =
  'w-full min-h-11 border-0 border-b border-line-soft bg-transparent py-3 text-[15px] text-ink focus:border-ink focus:outline-none'

interface DraftEditorProps {
  dealId: string
  draft: Message
  contactEmail: string | null
  kind: DraftKind
  pending: boolean
  run: RunAction
  onSent: () => void
}

// The one raised sheet. On phones the mailto handoff and "I sent it" live in a
// frosted bar pinned above the tab bar; from md up the same elements flow into
// the sheet footer (`md:contents` lets them join its flex row). One DOM copy,
// so there is only ever one "Open in my email" link.
export function DraftEditor({
  dealId,
  draft,
  contactEmail,
  kind,
  pending,
  run,
  onSent,
}: DraftEditorProps) {
  const [subject, setSubject] = useState(draft.subject ?? '')
  const [body, setBody] = useState(draft.content)
  const dirty = subject !== (draft.subject ?? '') || body !== draft.content

  const mailtoClass = buttonClass({
    variant: 'primary',
    size: 'lg',
    className: 'w-full max-md:col-span-2 md:w-auto',
  })

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="draft-h" className="display text-[32px] md:text-[40px]">
          {DRAFT_TITLES[kind]}
        </h2>
        <span className="serif text-[15px] text-subtle md:text-[17px]">
          Drafted by your copilot{draft.athlete_edited ? ', edited by you' : ''}
        </span>
      </div>

      <div className="mt-2 md:mt-4">
        <div className="grid grid-cols-[62px_1fr] items-center border-b border-line-soft text-[13px] text-subtle md:grid-cols-[72px_1fr]">
          <span>To</span>
          <span className="min-w-0 truncate py-3 text-[15px] text-ink">
            {contactEmail || 'No contact email yet'}
          </span>
        </div>
        <label className="grid grid-cols-[62px_1fr] items-center text-[13px] text-subtle md:grid-cols-[72px_1fr]">
          <span>Subject</span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={UNDERLINE_FIELD}
          />
        </label>
      </div>

      <label className="mt-1 block">
        <span className="sr-only">Body</span>
        <textarea
          rows={12}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full resize-y border-0 border-b border-transparent bg-transparent py-3 text-base leading-[1.65] text-ink focus:border-ink focus:outline-none"
        />
      </label>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 md:mt-2 md:border-t md:border-line-soft md:pt-5">
        <Button
          variant="text"
          disabled={pending}
          onClick={() => {
            const edited = dirty || draft.athlete_edited
            if (edited && !window.confirm('Replace your edited draft with a new version?')) return
            run(() => regenerateDraft(dealId, draft.id))
          }}
        >
          <RefreshIcon size={16} />
          {pending ? 'Working…' : 'Try another version'}
        </Button>
        <Button
          variant="text"
          disabled={pending || !dirty}
          onClick={() => run(() => saveDraftEdits(draft.id, dealId, subject, body))}
        >
          Save edits
        </Button>

        <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-[var(--tabbar-h)] max-md:z-20 max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:gap-x-4 max-md:border-t max-md:border-line-soft/70 max-md:bg-bg/85 max-md:px-5 max-md:pt-3.5 max-md:pb-3 max-md:backdrop-blur-xl max-md:backdrop-saturate-150 md:contents">
          {contactEmail ? (
            <a
              href={buildMailtoUrl({ to: contactEmail, subject, body })}
              onClick={() => {
                // Keep what they actually sent, even if they never hit Save.
                if (dirty) void saveDraftEdits(draft.id, dealId, subject, body)
                void recordMailtoClick(dealId, kind)
              }}
              className={`${mailtoClass} md:order-2 md:ml-auto`}
            >
              <MailIcon />
              Open in my email
            </a>
          ) : (
            <button type="button" disabled className={`${mailtoClass} md:order-2 md:ml-auto`}>
              <MailIcon />
              Open in my email
            </button>
          )}
          <Button
            variant="text"
            disabled={pending}
            className="max-md:col-start-2 max-md:row-start-2 md:order-1"
            onClick={() =>
              run(async () => {
                const result = await markSent(dealId, draft.id)
                if (!result?.error) onSent()
                return result
              })
            }
          >
            I sent it
          </Button>
          <p className="text-xs text-subtle max-md:col-start-1 max-md:row-start-2 md:order-3 md:basis-full md:text-right md:text-[13px]">
            <span className="md:hidden">Nothing sends until you press send.</span>
            <span className="hidden md:inline">
              Opens your email app. Nothing sends until you press send there.
            </span>
          </p>
        </div>
      </div>

      {!contactEmail && (
        <Notice tone="info" className="mt-4">
          <p>
            No contact email on file yet.{' '}
            <Link href="/brands" className="font-semibold underline">
              Add one from Brands
            </Link>{' '}
            before you send.
          </p>
        </Notice>
      )}

      {kind === 'outreach' && (
        <p className="mt-4 rounded-[10px] bg-surface-2 p-3 text-[13px] text-muted">
          Optional: if they write back, you can come back here and paste their reply. The copilot
          will help you negotiate. Totally fine to handle the reply yourself, too.
        </p>
      )}
    </>
  )
}
