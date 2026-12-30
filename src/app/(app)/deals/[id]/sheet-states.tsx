import { FOLLOW_UP_AFTER_MS } from '@/lib/deal-follow-up'
import { Button, ButtonLink } from '@/components/ui'
import { CheckIcon } from '@/components/icons'
import { generateCounterDraft, generateOutreachDraft } from './actions'
import type { RunAction } from './deal-types'

const FOLLOW_UP_DAYS = Math.round(FOLLOW_UP_AFTER_MS / (24 * 60 * 60 * 1000))

// The non-editor faces of the draft sheet. Each carries the `draft-h` heading
// the sheet is labelled by.

// The "did you hear back?" clock only starts when markSent moves the deal to
// `sent` (first outreach or a follow-up); a counter sent mid-negotiation
// doesn't start it, so don't promise a check-in then.
// `celebrate` is the moment right after "Email sent"; on a later visit the
// same panel is the resting state, without the animation.
export function SentMoment({
  brandName,
  followUpClock,
  celebrate,
}: {
  brandName: string
  followUpClock: boolean
  celebrate: boolean
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <span
        aria-hidden="true"
        className={`grid size-[72px] shrink-0 place-items-center rounded-full bg-agreed-soft text-agreed ${
          celebrate ? 'animate-pop' : ''
        }`}
      >
        <CheckIcon size={32} />
      </span>
      <h2 id="draft-h" className="display text-[32px] md:text-[40px]">
        {celebrate ? 'Sent. Nice work.' : `Sent. Waiting on ${brandName}.`}
      </h2>
      <p className="max-w-sm text-[15px] leading-relaxed text-muted">
        {followUpClock &&
          `We'll check in on Home in ${FOLLOW_UP_DAYS} days if they haven't replied. `}
        Paste their reply below whenever it lands.
      </p>
      {/* Right after sending, Home is the natural next stop; on later visits
          the paste box below is the next move. */}
      {celebrate && (
        <ButtonLink href="/dashboard" variant="secondary">
          Back to Home
        </ButtonLink>
      )}
    </div>
  )
}

function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children: string
  action: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <h2 id="draft-h" className="display text-[32px] md:text-[40px]">
        {title}
      </h2>
      <p className="max-w-sm text-[15px] leading-relaxed text-muted">{children}</p>
      {action}
    </div>
  )
}

// Closed out: no red call to action pulling the athlete back in.
export function DeadState() {
  return (
    <EmptyState
      title="You closed this one out"
      action={
        <ButtonLink href="/brands" variant="secondary">
          See your brand matches
        </ButtonLink>
      }
    >
      Not every deal works out. Your next match is a few clicks away.
    </EmptyState>
  )
}

export function NoDraftState({
  dealId,
  pending,
  run,
}: {
  dealId: string
  pending: boolean
  run: RunAction
}) {
  return (
    <EmptyState
      title="No draft yet"
      action={
        <Button
          size="lg"
          disabled={pending}
          onClick={() => run(() => generateOutreachDraft(dealId))}
        >
          {pending ? 'Drafting…' : 'Draft outreach email'}
        </Button>
      }
    >
      Your copilot writes the first email from your interview answers. You always review it before
      anything goes out.
    </EmptyState>
  )
}

export function ReplyPastedState({
  dealId,
  pending,
  run,
}: {
  dealId: string
  pending: boolean
  run: RunAction
}) {
  return (
    <EmptyState
      title="They replied"
      action={
        <Button
          size="lg"
          disabled={pending}
          onClick={() => run(() => generateCounterDraft(dealId))}
        >
          {pending ? 'Drafting…' : 'Draft my reply'}
        </Button>
      }
    >
      Your copilot can draft a response built around what you said matters to you.
    </EmptyState>
  )
}

// An agreed or closed deal whose last email is sent: no next move to push,
// but the brand may still write back, so the paste link sits under this.
export function StillTalkingState({ brandName }: { brandName: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 id="draft-h" className="serif text-[24px] md:text-[26px]">
        Still talking with {brandName}?
      </h2>
      <p className="text-[15px] leading-relaxed text-muted">
        If they write back, paste their reply below.
      </p>
    </div>
  )
}

export function AgreedMoment() {
  return (
    <div className="flex items-center gap-4 border-y border-line py-6">
      <span
        aria-hidden="true"
        className="grid size-14 shrink-0 animate-pop place-items-center rounded-full bg-agreed-soft text-agreed"
      >
        <CheckIcon size={28} />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="display text-[28px] md:text-[34px]">Deal agreed. Nice work.</h2>
        <p className="max-w-md text-[15px] text-muted">
          Run through your checks before you start. Once you&apos;ve delivered, mark it closed from
          More actions.
        </p>
      </div>
    </div>
  )
}
