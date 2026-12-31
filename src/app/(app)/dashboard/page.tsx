import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { needsFollowUp } from '@/lib/deal-follow-up'
import { visitorTimeZone } from '@/lib/visitor-time-zone'
import { DEAL_GROUPS, dealStage, type DealGroupKey } from '@/lib/deal-stage'
import { ButtonLink, BrandMark, cardClass } from '@/components/ui'
import { ChevronRightIcon } from '@/components/icons'
import type { Brand, Deal, Message } from '@/lib/supabase/types'
import { FollowUpPrompt } from './follow-up-prompt'
import { PastDeals } from './past-deals'

type DealWithBrand = Deal & {
  brands: Brand
  messages: Pick<Message, 'direction' | 'created_at'>[]
}

const SCOREBOARD_KEYS = [
  'move',
  'waiting',
  'negotiating',
  'agreed',
] as const satisfies readonly DealGroupKey[]
const IN_PLAY_KEYS: readonly DealGroupKey[] = ['waiting', 'negotiating', 'agreed']

// Status text in its stage color, instead of a chip. "Your move" is the only
// accent; everything else is quieter.
const STATUS_TEXT: Record<ReturnType<typeof dealStage>['tone'], string> = {
  move: 'text-accent-text font-semibold',
  draft: 'text-accent-text font-semibold',
  wait: 'text-muted font-medium',
  nego: 'text-nego font-semibold',
  agreed: 'text-agreed font-semibold',
  closed: 'text-muted font-medium',
  warn: 'text-warn font-semibold',
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, { data: interview }, { data: dealRows }] = await Promise.all([
    supabase.from('profiles').select('full_name, onboarding_completed_at').eq('id', user.id).maybeSingle(),
    supabase.from('interviews').select('id').eq('athlete_id', user.id).maybeSingle(),
    supabase
      .from('deals')
      .select('*, brands(*), messages(direction, created_at)')
      .eq('athlete_id', user.id)
      .order('updated_at', { ascending: false }),
  ])

  if (!profile?.onboarding_completed_at) redirect('/onboarding')
  if (!interview) redirect('/onboarding')

  const deals = (dealRows ?? []) as unknown as DealWithBrand[]
  const now = new Date()
  const timeZone = visitorTimeZone(await headers())
  const followUps = deals.filter((deal) => needsFollowUp(deal, now))

  const firstName = profile.full_name?.split(' ')[0]
  const moveDeals = deals.filter((deal) => dealStage(deal.status).group === 'move')
  const description =
    moveDeals.length > 0
      ? `${moveDeals.length} deal${moveDeals.length === 1 ? '' : 's'} need${
          moveDeals.length === 1 ? 's' : ''
        } you. Start with ${moveDeals[0].brands.name}.`
      : deals.length > 0
        ? 'Nothing needs you right now. Find more brands to keep the pipeline moving.'
        : 'Your pipeline starts with one email.'

  const counts = Object.fromEntries(
    DEAL_GROUPS.map((g) => [g.key, deals.filter((deal) => dealStage(deal.status).group === g.key).length]),
  ) as Record<DealGroupKey, number>

  const inPlayDeals = deals.filter((deal) => IN_PLAY_KEYS.includes(dealStage(deal.status).group))
  const pastDeals = deals.filter((deal) => dealStage(deal.status).group === 'past')
  const nextDeal = moveDeals[0]

  return (
    <div className="flex flex-col gap-10 md:gap-12">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <p className="text-[13px] tracking-[0.02em] text-subtle tabular-nums">{formatToday(now, timeZone)}</p>
          <h1 className="display mt-2.5 text-[76px] break-words md:text-[104px]">
            {firstName ? `Hey ${firstName}.` : 'Your pipeline.'}
          </h1>
          <p className="body-serif mt-3.5 max-w-2xl text-[20px] leading-snug text-muted md:text-[23px]">
            {description}
          </p>
        </div>
        <Link
          href="/brands"
          className="inline-flex min-h-11 items-center text-[15px] font-medium text-ink underline decoration-line underline-offset-[5px] hover:text-accent-text hover:decoration-accent-text"
        >
          {deals.length > 0 ? 'Find more brands' : 'Find brands'}
        </Link>
      </header>

      {nextDeal && (
        <section
          aria-labelledby="next-move"
          className="rounded-[22px] bg-band p-5 pt-[22px] text-band-ink shadow-sheet md:rounded-[4px] md:border-t-[3px] md:border-accent md:bg-surface md:p-9 md:text-ink"
        >
          <div className="flex flex-wrap items-center gap-x-7 gap-y-4 xl:flex-nowrap">
            <div className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-x-6 gap-y-3 md:flex-nowrap xl:basis-auto">
              <span className="md:hidden">
                <BrandMark name={nextDeal.brands.name} size="lg" logoPath={nextDeal.brands.logo_path} />
              </span>
              <span className="hidden md:block">
                <BrandMark name={nextDeal.brands.name} size="xl" logoPath={nextDeal.brands.logo_path} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="next-move" className="text-[13px] font-semibold text-band-accent md:text-accent-text">
                  Your next move
                </h2>
                <p className="display mt-1.5 text-[40px] text-band-ink break-words md:text-[48px] md:text-ink">
                  {nextDeal.brands.name}
                </p>
              </div>
            </div>
            <p className="basis-full text-[15px] leading-relaxed text-band-muted md:flex-1 md:basis-[260px] md:text-[16px] md:text-muted xl:flex-initial">
              {nextMoveSentence(nextDeal, timeZone)}
            </p>
            <ButtonLink href={`/deals/${nextDeal.id}`} size="lg" className="w-full md:w-auto md:shrink-0">
              {nextMoveAction(nextDeal)}
              <ChevronRightIcon size={18} aria-hidden="true" />
            </ButtonLink>
          </div>
        </section>
      )}

      {deals.length > 0 && (
        <section aria-label="Pipeline">
          {/* A description list so screen readers hear "Your move: 2", not "2, Your move". */}
          <dl className="grid grid-cols-4 border-t border-ink md:border-b md:border-b-line">
            {SCOREBOARD_KEYS.map((key, index) => {
              const group = DEAL_GROUPS.find((g) => g.key === key)!
              const hot = key === 'move' && counts[key] > 0
              return (
                <div
                  key={key}
                  className={`flex flex-col-reverse justify-end pt-3.5 pb-1 md:px-6 md:pt-5 md:pb-5.5 ${
                    index > 0 ? 'border-l border-line-soft pl-3' : 'md:pl-0'
                  }`}
                >
                  <dt className={`mt-1.5 text-xs md:mt-2 md:text-sm ${hot ? 'text-ink' : 'text-muted'}`}>
                    {group.label}
                  </dt>
                  <dd
                    className={`display text-[46px] tabular-nums md:text-[80px] ${hot ? 'text-accent-text' : ''}`}
                  >
                    {counts[key]}
                  </dd>
                </div>
              )
            })}
          </dl>
        </section>
      )}

      {followUps.length > 0 && (
        <section aria-label="Follow-ups" className="-mt-4 md:-mt-6">
          <ul className="flex flex-col gap-4">
            {followUps.map((deal) => (
              <FollowUpPrompt key={deal.id} dealId={deal.id} brandName={deal.brands.name} />
            ))}
          </ul>
        </section>
      )}

      {deals.length === 0 ? (
        <div className={`${cardClass} flex flex-col gap-3 p-6`}>
          <p className="text-[15px] text-muted">
            No deals yet. Pick a brand that fits you and your copilot drafts the first email.
          </p>
          <Link href="/brands" className="self-start text-[15px] font-semibold text-accent-text underline">
            See your brand matches
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {moveDeals.length > 0 && (
            <DealGroup id="group-move" title="Your move" deals={moveDeals} timeZone={timeZone} />
          )}
          {inPlayDeals.length > 0 && (
            <DealGroup id="group-in-play" title="In play" deals={inPlayDeals} timeZone={timeZone} />
          )}
          {/* Its own sibling, so past deals are never announced as part of "In play"
              and the disclosure keeps its state when the groups change. */}
          {pastDeals.length > 0 && (
            <div className="-mt-6">
              <PastDeals count={pastDeals.length}>
                <DealRows deals={pastDeals} timeZone={timeZone} />
              </PastDeals>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function DealGroup({
  id,
  title,
  deals,
  timeZone,
}: {
  id: string
  title: string
  deals: DealWithBrand[]
  timeZone: string
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="flex items-baseline gap-3">
        <span className="serif text-[26px] md:text-[30px]">{title}</span>
        <span className="text-sm text-subtle tabular-nums">{deals.length}</span>
      </h2>
      <DealRows deals={deals} timeZone={timeZone} />
    </section>
  )
}

function DealRows({ deals, timeZone }: { deals: DealWithBrand[]; timeZone: string }) {
  return (
    <ul className="mt-1">
      {deals.map((deal) => {
        const stage = dealStage(deal.status)
        return (
          <li key={deal.id} className="border-b border-line-soft">
            <Link
              href={`/deals/${deal.id}`}
              className="grid min-h-[68px] grid-cols-[44px_minmax(0,1fr)_16px] items-center gap-x-3.5 py-2 hover:bg-surface-2 md:-mx-3 md:min-h-[76px] md:grid-cols-[44px_minmax(0,1fr)_auto_64px_16px] md:gap-x-[18px] md:rounded-[4px] md:px-3"
            >
              <span className="col-start-1 row-span-2 row-start-1 md:row-span-1">
                <BrandMark name={deal.brands.name} logoPath={deal.brands.logo_path} />
              </span>
              <span className="col-start-2 row-start-1 flex min-w-0 flex-col">
                <span className="font-semibold text-ink">{deal.brands.name}</span>
                <span className="hidden text-sm text-subtle md:block">{deal.brands.domain}</span>
              </span>
              <span
                className={`col-start-2 row-start-2 text-[13px] md:col-start-3 md:row-start-1 md:text-sm ${STATUS_TEXT[stage.tone]}`}
              >
                {stage.label}
              </span>
              <span className="hidden text-right text-sm text-subtle tabular-nums md:block">
                {formatShortDate(lastActivityDate(deal), timeZone)}
              </span>
              <ChevronRightIcon
                size={16}
                aria-hidden="true"
                className="col-start-3 row-span-2 row-start-1 shrink-0 text-subtle md:col-start-5 md:row-span-1"
              />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

// A new deal starts with no message; the draft only exists once the athlete
// asks for one on the deal page.
function hasDraft(deal: DealWithBrand): boolean {
  return deal.messages.some((m) => m.direction === 'outbound_draft')
}

// One honest sentence from what we know: the status and the dates on record.
function nextMoveSentence(deal: DealWithBrand, timeZone: string): string {
  if (deal.status === 'reply_received') {
    const repliedAt = latestInboundDate(deal)
    return repliedAt
      ? `They replied on ${formatShortDate(repliedAt, timeZone)}. Read it and draft your counter.`
      : 'They replied. Read it and draft your counter.'
  }
  return hasDraft(deal)
    ? 'Your outreach is drafted and ready for your edit.'
    : 'Ready for your first email. Your copilot drafts it in your voice.'
}

function nextMoveAction(deal: DealWithBrand): string {
  if (deal.status === 'reply_received') return 'Read reply'
  return hasDraft(deal) ? 'Review draft' : 'Draft outreach'
}

function latestInboundDate(deal: DealWithBrand): string | undefined {
  return deal.messages
    .filter((m) => m.direction === 'inbound_pasted')
    .map((m) => m.created_at)
    .sort()
    .at(-1)
}

function lastActivityDate(deal: DealWithBrand): string {
  const latestMessage = deal.messages
    .map((m) => m.created_at)
    .sort()
    .at(-1)
  return latestMessage ?? deal.updated_at
}

function formatShortDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
  })
}

function formatToday(now: Date, timeZone: string): string {
  return now.toLocaleDateString('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}
