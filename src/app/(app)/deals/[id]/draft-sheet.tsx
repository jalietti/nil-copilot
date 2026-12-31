'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { buildGmailComposeUrl, buildMailtoUrl } from '@/lib/mailto'
import { draftVersionKey } from '@/lib/deal-thread'
import { clearHandedOff, isHandedOff, markHandedOff } from '@/lib/draft-handoff'
import type { DraftKind } from '@/lib/draft-kind'
import type { Message } from '@/lib/supabase/types'
import type { HandoffMethod } from '@/lib/validators/action-inputs'
import { Button, Notice, buttonClass } from '@/components/ui'
import { CheckIcon, MailIcon, RefreshIcon } from '@/components/icons'
import { markSent, recordDraftHandoff, regenerateDraft, saveDraftEdits } from './actions'
import { CopyButton } from './copy-button'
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
  agreed: boolean
  // They've opened (or copied) this draft, so "did you send it?" is the question.
  handedOff: boolean
  pending: boolean
  run: RunAction
  onSent: () => void
}

// The one raised sheet. On phones the handoff buttons and "Email sent" live in
// a frosted bar pinned above the tab bar; from md up the same elements flow
// into the sheet footer (`md:contents` lets them join its flex row).
//
// The primary handoff differs by screen size (ADR 5). Phones lead with mailto,
// which opens the Gmail (or Mail) app already filled in; Gmail's web compose
// link is unreliable there. Desktops lead with Gmail compose, because there
// mailto opens a desktop mail app most athletes never set up. Copy covers
// every other provider on both.
//
// One primary action at a time: opening the email, then, once they have,
// "Email sent". It gets a row of its own and the button they just tapped must
// not move, or a double tap would mark an unsent email as sent.
export function DraftEditor({
  dealId,
  draft,
  contactEmail,
  kind,
  agreed,
  handedOff,
  pending,
  run,
  onSent,
}: DraftEditorProps) {
  const [subject, setSubject] = useState(draft.subject ?? '')
  const [body, setBody] = useState(draft.content)
  const sentPromptRef = useRef<HTMLDivElement>(null)
  const versionKey = draftVersionKey(draft)
  // On desktop the prompt sits at the end of a tall sheet, so bring it into
  // view when they come back. Never on the click itself: that would slide
  // "Email sent" under the second half of a double click.
  useEffect(() => {
    const reveal = () => {
      if (isHandedOff(versionKey)) sentPromptRef.current?.scrollIntoView({ block: 'nearest' })
    }
    // After a reload the prompt renders just after this effect runs.
    const frame = requestAnimationFrame(reveal)
    window.addEventListener('focus', reveal)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('focus', reveal)
    }
  }, [versionKey])
  const dirty = subject !== (draft.subject ?? '') || body !== draft.content

  const primaryClass = buttonClass({
    variant: handedOff ? 'secondary' : 'primary',
    size: 'lg',
    className: 'w-full max-md:px-4 md:order-2 md:w-auto',
  })

  function recordHandoff(method: HandoffMethod) {
    // Keep what they actually sent, even if they never hit Save.
    if (dirty) void saveDraftEdits(draft.id, dealId, subject, body)
    void recordDraftHandoff(dealId, kind, method)
    markHandedOff(versionKey)
  }

  function confirmSent() {
    run(async () => {
      const result = await markSent(dealId, draft.id)
      if (!result?.error) {
        clearHandedOff(versionKey)
        onSent()
      }
      return result
    })
  }

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="draft-h" className="display text-[32px] md:text-[40px]">
          {agreed && kind === 'counter' ? 'Your reply' : DRAFT_TITLES[kind]}
        </h2>
        <span className="serif text-[15px] text-subtle md:text-[17px]">
          Drafted by your copilot{draft.athlete_edited ? ', edited by you' : ''}
        </span>
      </div>

      <div className="mt-2 md:mt-4">
        <div className="grid grid-cols-[62px_1fr] items-center border-b border-line-soft text-[13px] text-subtle md:grid-cols-[72px_1fr]">
          <span>To</span>
          <span className="flex min-w-0 items-center">
            <span className="min-w-0 flex-1 truncate py-3 text-[15px] text-ink">
              {contactEmail || 'No contact email yet'}
            </span>
            {contactEmail && <CopyButton text={contactEmail} label="Copy address" iconOnly />}
          </span>
        </div>
        <div className="grid grid-cols-[62px_1fr] items-center text-[13px] text-subtle md:grid-cols-[72px_1fr]">
          <label htmlFor="draft-subject">Subject</label>
          <span className="flex min-w-0 items-center">
            <input
              id="draft-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={`${UNDERLINE_FIELD} min-w-0`}
            />
            <CopyButton text={subject} label="Copy subject" iconOnly />
          </span>
        </div>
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
      <p className="pb-2 text-[13px] text-muted">
        Written by AI. Make sure every line is true before you send it.
      </p>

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
        {dirty && (
          <Button
            variant="text"
            disabled={pending}
            onClick={() => run(() => saveDraftEdits(draft.id, dealId, subject, body))}
          >
            Save edits
          </Button>
        )}

        <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-[var(--tabbar-h)] max-md:z-20 max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:gap-x-4 max-md:border-t max-md:border-line-soft/70 max-md:bg-bg/85 max-md:px-5 max-md:pt-3.5 max-md:pb-3 max-md:backdrop-blur-xl max-md:backdrop-saturate-150 md:contents">
          {handedOff && (
            <div
              ref={sentPromptRef}
              className="flex scroll-mb-8 flex-col gap-2 max-md:col-span-2 max-md:pb-2.5 md:order-4 md:mt-3 md:basis-full md:flex-row md:items-center md:justify-between md:gap-6 md:border-t md:border-line-soft md:pt-5"
            >
              <p role="status" className="text-[14px] text-ink md:text-[15px]">
                Did you press send? Mark it here to keep this deal up to date.
              </p>
              <Button size="lg" disabled={pending} onClick={confirmSent} className="shrink-0">
                <CheckIcon size={18} />
                Email sent
              </Button>
            </div>
          )}
          {/* `contents` on phones so both join the bar's grid; one right-aligned
              group from md up, so they wrap together. */}
          <div className="contents md:order-2 md:ml-auto md:flex md:flex-wrap md:justify-end md:gap-3">
            {contactEmail ? (
              <>
                <a
                  href={buildMailtoUrl({ to: contactEmail, subject, body })}
                  onClick={() => recordHandoff('mailto')}
                  className={`${primaryClass} md:hidden`}
                >
                  <MailIcon />
                  Open in my email
                </a>
                <a
                  href={buildGmailComposeUrl({ to: contactEmail, subject, body })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordHandoff('gmail')}
                  className={`${primaryClass} max-md:hidden`}
                >
                  <MailIcon />
                  Open in Gmail
                </a>
              </>
            ) : (
              <button type="button" disabled className={primaryClass}>
                <MailIcon />
                <span className="md:hidden">Open in my email</span>
                <span className="max-md:hidden">Open in Gmail</span>
              </button>
            )}
            <CopyButton
              text={body}
              label="Copy email"
              compactLabel="Copy"
              className="max-md:px-5 md:order-1"
              onCopied={() => recordHandoff('copy')}
            />
          </div>
          {!handedOff && (
            <Button
              variant="text"
              disabled={pending}
              className="max-md:col-start-2 max-md:row-start-2 md:order-1"
              onClick={confirmSent}
            >
              I already sent it
            </Button>
          )}
          <p className="text-xs text-subtle max-md:col-start-1 max-md:min-h-11 md:order-3 md:basis-full md:text-right md:text-[13px]">
            Nothing sends until you press send.
            {contactEmail && (
              // The split is by width, not device: a narrow or zoomed desktop
              // window lands here too, so Gmail stays one tap away.
              <span className="md:hidden">
                {' '}
                Or{' '}
                <a
                  href={buildGmailComposeUrl({ to: contactEmail, subject, body })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordHandoff('gmail')}
                  className="inline-block py-1 underline hover:text-ink"
                >
                  open in Gmail
                </a>
                .
              </span>
            )}
            {contactEmail && (
              <span className="max-md:hidden">
                {' '}
                Not on Gmail? Copy it, or{' '}
                <a
                  href={buildMailtoUrl({ to: contactEmail, subject, body })}
                  onClick={() => recordHandoff('mailto')}
                  className="underline hover:text-ink"
                >
                  open your mail app
                </a>
                .
              </span>
            )}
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
    </>
  )
}
