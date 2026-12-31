'use client'

import { useState, useSyncExternalStore, useTransition } from 'react'
import Link from 'next/link'
import { draftKind } from '@/lib/draft-kind'
import { dealComplianceCheck } from '@/lib/deal-compliance'
import { isPastAgreement } from '@/lib/deal-stage'
import { isHandedOff, subscribeHandoff } from '@/lib/draft-handoff'
import { activeDraft as liveDraft, draftVersionKey, isWaitingOnBrand } from '@/lib/deal-thread'
import type { DealStatus, Message } from '@/lib/supabase/types'
import type { DealVisaReminder } from '@/lib/visa-guidance'
import { BrandMark, Notice, StageChip, sheetClass } from '@/components/ui'
import { ArrowLeftIcon } from '@/components/icons'
import { ComplianceCheck } from './compliance-check'
import { Conversation } from './conversation'
import type { ActionResult } from './deal-types'
import { DraftEditor } from './draft-sheet'
import { MoreActionsMenu } from './more-actions-menu'
import { ReplyPaste } from './reply-paste'
import {
  AgreedMoment,
  DeadState,
  NoDraftState,
  ReplyPastedState,
  SentMoment,
  StillTalkingState,
} from './sheet-states'
import { StageStepper } from './stage-stepper'
import { VisaNote } from './visa-note'

interface Props {
  dealId: string
  dealStatus: DealStatus
  brandName: string
  brandLogoPath: string | null
  domain: string
  contactEmail: string | null
  messages: Message[]
  visaReminder: DealVisaReminder | null
  schoolAthlete: boolean
  // Why the first draft, started from the brand's report, didn't get written.
  draftProblem: keyof typeof DRAFT_PROBLEMS | null
}

const DRAFT_PROBLEMS = {
  failed: 'That draft didn’t get written. The deal is saved. Try it again from here.',
  limit: 'We’re at today’s drafting limit. The deal is saved. Come back tomorrow and draft it from here.',
}

export function DealThread({
  dealId,
  dealStatus,
  brandName,
  brandLogoPath,
  domain,
  contactEmail,
  messages,
  visaReminder,
  schoolAthlete,
  draftProblem,
}: Props) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(draftProblem && DRAFT_PROBLEMS[draftProblem])
  // The id of the draft the athlete just confirmed sending. The "Sent" moment
  // shows only while that draft is still the latest message, so it clears
  // as soon as a reply is pasted or a new draft is generated.
  const [sentDraftId, setSentDraftId] = useState<string | null>(null)

  const last = messages.at(-1)
  const justSent = sentDraftId !== null && sentDraftId === last?.id
  // A draft the athlete confirmed sending is history: it moves to the
  // conversation and the editor stops offering it (this survives a reload).
  // A dead deal has no next move, so its unsent draft is history too.
  const activeDraft = dealStatus === 'dead' ? null : liveDraft(messages)
  const priorMessages = activeDraft ? messages.slice(0, -1) : messages
  const editing = activeDraft !== null && !justSent
  // The server can't know, so the first paint assumes it hasn't been opened.
  const handedOff = useSyncExternalStore(
    subscribeHandoff,
    () => activeDraft !== null && isHandedOff(draftVersionKey(activeDraft)),
    () => false,
  )
  const compliance = dealComplianceCheck(dealStatus, schoolAthlete)

  function run(action: () => Promise<ActionResult>) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result && 'error' in result && result.error) setError(result.error)
    })
  }

  return (
    // Phones get extra bottom room while editing so the pinned action bar
    // never covers the end of the draft.
    <div className={`flex max-w-[1120px] flex-col ${editing ? (handedOff ? 'max-md:pb-64' : 'max-md:pb-40') : ''}`}>
      <Link
        href="/dashboard"
        className="-mt-1 inline-flex h-11 items-center gap-1.5 self-start text-sm font-semibold text-ink hover:text-accent-text md:font-medium md:text-muted"
      >
        <ArrowLeftIcon size={16} />
        <span className="md:hidden">Deals</span>
        <span className="hidden md:inline">All deals</span>
      </Link>

      <header className="mt-2 flex items-start gap-3.5 md:mt-5 md:items-center md:gap-5">
        <span className="md:hidden">
          <BrandMark name={brandName} size="lg" logoPath={brandLogoPath} />
        </span>
        <span className="hidden md:block">
          <BrandMark name={brandName} size="xl" logoPath={brandLogoPath} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <h1 className="display max-w-full text-[44px] [overflow-wrap:anywhere] md:text-[88px]">
            {brandName}
          </h1>
          {/* Phones: domain and email on separate lines; a long email truncates
              rather than breaking mid-word. */}
          <p className="flex max-w-full min-w-0 flex-col text-sm text-subtle md:flex-row md:gap-1.5">
            <span className="truncate">{domain}</span>
            <span aria-hidden="true" className="hidden md:inline">
              ·
            </span>
            <span className="truncate">{contactEmail || 'No contact email yet'}</span>
          </p>
          <StageChip status={dealStatus} />
        </div>
        <MoreActionsMenu dealId={dealId} dealStatus={dealStatus} pending={pending} run={run} />
      </header>

      <div className="mt-5 md:mt-9">
        <StageStepper status={dealStatus} />
      </div>

      {visaReminder && (
        <div className="mt-5 md:mt-7">
          <VisaNote reminder={visaReminder} />
        </div>
      )}

      {dealStatus === 'agreed' && (
        <div className="mt-6">
          <AgreedMoment />
        </div>
      )}

      {compliance && (
        <div className={compliance.agreed ? '' : 'mt-6'}>
          <ComplianceCheck key={compliance.heading} check={compliance} />
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-start gap-x-12 gap-y-6 md:mt-10">
        <section
          aria-labelledby="draft-h"
          className={`${sheetClass} min-w-0 flex-[999_1_480px] p-5 max-md:basis-full md:order-2 max-md:rounded-[18px] md:px-8 md:py-7`}
        >
          {justSent ? (
            <SentMoment brandName={brandName} followUpClock={dealStatus === 'sent'} celebrate />
          ) : activeDraft ? (
            <DraftEditor
              key={draftVersionKey(activeDraft)}
              dealId={dealId}
              draft={activeDraft}
              contactEmail={contactEmail}
              kind={draftKind(messages.slice(0, -1))}
              agreed={isPastAgreement(dealStatus)}
              handedOff={handedOff}
              pending={pending}
              run={run}
              onSent={() => setSentDraftId(activeDraft.id)}
            />
          ) : dealStatus === 'dead' ? (
            <DeadState />
          ) : isWaitingOnBrand(messages, dealStatus) ? (
            <SentMoment
              brandName={brandName}
              followUpClock={dealStatus === 'sent'}
              celebrate={false}
            />
          ) : messages.length === 0 ? (
            <NoDraftState dealId={dealId} pending={pending} run={run} />
          ) : last?.direction === 'inbound_pasted' ? (
            <ReplyPastedState dealId={dealId} pending={pending} run={run} />
          ) : (
            <StillTalkingState brandName={brandName} />
          )}
          <div className="mt-6 border-t border-line pt-5 empty:hidden">
            {/* A new message, or "Email sent" stamping the draft, resets the
                box, so a paste opened under one state never lingers (or keeps
                a dead Cancel) in the next. */}
            <ReplyPaste
              key={`${last?.id}:${last?.sent_at ?? ''}`}
              dealId={dealId}
              dealStatus={dealStatus}
              brandName={brandName}
              messages={messages}
              pending={pending}
              run={run}
            />
          </div>
          {error && (
            <div className="mt-5">
              <Notice tone="error">{error}</Notice>
            </div>
          )}
        </section>

        <div className="min-w-0 flex-[1_1_340px] md:max-w-[440px] max-md:basis-full md:order-1">
          <Conversation
            brandName={brandName}
            priorMessages={priorMessages}
            hasActiveDraft={activeDraft !== null}
          />
        </div>
      </div>
    </div>
  )
}
