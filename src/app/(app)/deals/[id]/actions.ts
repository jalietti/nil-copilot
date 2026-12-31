'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { draftOutreachEmail, draftCounterEmail, draftFollowUpEmail } from '@/lib/draft-email'
import { track } from '@/lib/analytics'
import { draftEditUpdate, regeneratedDraftUpdate } from '@/lib/draft-edits'
import { draftKind, type DraftKind } from '@/lib/draft-kind'
import { activeDraft, canMarkSent } from '@/lib/deal-thread'
import { needsFollowUp, nextDealStatus } from '@/lib/deal-follow-up'
import { isPastAgreement } from '@/lib/deal-stage'
import { reportError } from '@/lib/observability/sentry'
import { withUsageContext } from '@/lib/usage'
import { CHECK_FAILED, claimDailyAllowance } from '@/lib/usage-guard'
import { NOT_SAVED, saveFailed } from '@/lib/action-errors'
import {
  brandReplySchema,
  dealOutcomeSchema,
  draftEditSchema,
  draftKindSchema,
  handoffMethodSchema,
  isRecordId,
  type HandoffMethod,
} from '@/lib/validators/action-inputs'
import type { Brand, Deal, DealStatus, Interview, Message, Profile } from '@/lib/supabase/types'

class DailyDraftLimitReached extends Error {}

// Drafting calls are recorded (owner-only api_usage) against the athlete, and
// refused once the athlete hits today's draft limit (usage-guard).
async function drafting<T>(athleteId: string, fn: () => Promise<T>): Promise<T> {
  const blocked = await claimDailyAllowance('draft', athleteId)
  if (blocked) throw new DailyDraftLimitReached(blocked)
  return withUsageContext({ source: 'draft', athleteId }, fn)
}

const DRAFTING_FAILED = 
  'That draft didn’t come through. Nothing here was changed. Give it a minute, then tap it again.'

// The athlete-facing message for a failed draft. Hitting the daily limit is
// expected, so only real failures are reported.
function draftingError(e: unknown, action: string): string {
  if (e instanceof DailyDraftLimitReached) return e.message
  reportError(e, { action })
  return DRAFTING_FAILED
}

function trackStatusChange(athleteId: string, dealId: string, from: DealStatus, to: DealStatus) {
  if (from === to) return
  after(() => track('deal_status_changed', athleteId, { deal_id: dealId, from, to }))
}

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

interface DealContext {
  dealId: string
  athleteId: string
  dealStatus: DealStatus
  deal: Pick<Deal, 'status' | 'sent_at' | 'updated_at'>
  brand: Brand
  profile: Profile
  interview: Interview
  messages: Message[]
  fitReason: string
}

const DEAL_NOT_FOUND = 'We can’t find that deal. Go to Home and open it from there.'

async function loadDealContext(dealId: string): Promise<DealContext | { error: string }> {
  if (!isRecordId(dealId)) return { error: DEAL_NOT_FOUND }
  const { supabase, user } = await requireUser()

  const { data: deal } = await supabase
    .from('deals')
    .select('id, brand_id, athlete_id, status, sent_at, updated_at')
    .eq('id', dealId)
    .maybeSingle()
  if (!deal) return { error: DEAL_NOT_FOUND }

  const [{ data: brand }, { data: profile }, { data: interview }, { data: messages }, { data: match }] =
    await Promise.all([
      supabase.from('brands').select('*').eq('id', deal.brand_id).single(),
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('interviews').select('*').eq('athlete_id', user.id).maybeSingle(),
      supabase
        .from('messages')
        .select('*')
        .eq('deal_id', dealId)
        .order('created_at', { ascending: true }),
      supabase
        .from('brand_matches')
        .select('fit_reason')
        .eq('athlete_id', user.id)
        .eq('brand_id', deal.brand_id)
        .maybeSingle(),
    ])

  if (!brand || !profile) return { error: 'Something’s missing from this deal or your profile. Refresh the page, then check your profile in Account.' }
  if (!interview) return { error: 'Finish your interview first, then come back for the draft. It’s how your copilot learns to sound like you.' }

  return {
    dealId,
    athleteId: user.id,
    dealStatus: deal.status,
    deal,
    brand: brand as Brand,
    profile: profile as Profile,
    interview: interview as Interview,
    messages: (messages ?? []) as Message[],
    fitReason: match?.fit_reason ?? '',
  }
}

// The first email of a deal, so never a second one: it takes seconds to write,
// and the deal can be reopened and the button pressed again meanwhile.
export async function generateOutreachDraft(
  dealId: string,
): Promise<{ error?: string; limitReached?: boolean }> {
  const ctx = await loadDealContext(dealId)
  if ('error' in ctx) return { error: ctx.error }
  if (ctx.messages.length > 0) {
    revalidatePath(`/deals/${dealId}`)
    return {}
  }

  let draft
  try {
    draft = await drafting(ctx.athleteId, () =>
      draftOutreachEmail({
        profile: ctx.profile,
        interview: ctx.interview,
        brand: ctx.brand,
        fitReason: ctx.fitReason,
      }),
    )
  } catch (e) {
    return {
      error: draftingError(e, 'generateOutreachDraft'),
      limitReached: e instanceof DailyDraftLimitReached && e.message !== CHECK_FAILED,
    }
  }

  const supabase = await createClient()
  const { data: written, error: checkError } = await supabase
    .from('messages')
    .select('id')
    .eq('deal_id', dealId)
    .limit(1)
  if (checkError) return { error: saveFailed(checkError, 'generateOutreachDraft', DRAFTING_FAILED) }
  if (written.length > 0) {
    revalidatePath(`/deals/${dealId}`)
    return {}
  }
  const { error } = await supabase.from('messages').insert({
    deal_id: dealId,
    direction: 'outbound_draft',
    subject: draft.subject,
    content: draft.body,
  })
  if (error) return { error: saveFailed(error, 'generateOutreachDraft', DRAFTING_FAILED) }
  after(() =>
    track('outreach_draft_generated', ctx.athleteId, {
      deal_id: dealId,
      brand_id: ctx.brand.id,
      voice_profile: ctx.interview.voice_profile !== null,
    }),
  )
  revalidatePath(`/deals/${dealId}`)
  return {}
}

export async function generateCounterDraft(dealId: string): Promise<{ error?: string }> {
  const ctx = await loadDealContext(dealId)
  if ('error' in ctx) return { error: ctx.error }
  if (ctx.messages.at(-1)?.direction !== 'inbound_pasted') {
    return { error: 'Paste the brand’s reply first. Your copilot writes the answer from it.' }
  }

  let draft
  try {
    draft = await drafting(ctx.athleteId, () =>
      draftCounterEmail({
        profile: ctx.profile,
        interview: ctx.interview,
        brand: ctx.brand,
        thread: ctx.messages,
        agreed: isPastAgreement(ctx.dealStatus),
      }),
    )
  } catch (e) {
    return { error: draftingError(e, 'generateCounterDraft') }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('messages').insert({
    deal_id: dealId,
    direction: 'outbound_draft',
    subject: draft.subject,
    content: draft.body,
  })
  if (error) return { error: saveFailed(error, 'generateCounterDraft', DRAFTING_FAILED) }
  const status = nextDealStatus(ctx.dealStatus, 'counter_drafted')
  // Drafting takes seconds: skip this if the athlete moved the deal meanwhile.
  await supabase.from('deals').update({ status }).eq('id', dealId).eq('status', ctx.dealStatus)
  after(() =>
    track('counter_draft_generated', ctx.athleteId, {
      deal_id: dealId,
      voice_profile: ctx.interview.voice_profile !== null,
    }),
  )
  trackStatusChange(ctx.athleteId, dealId, ctx.dealStatus, status)
  revalidatePath(`/deals/${dealId}`)
  return {}
}

export async function saveDraftEdits(
  messageId: string,
  dealId: string,
  subject: string,
  content: string,
): Promise<{ error?: string }> {
  if (!isRecordId(messageId) || !isRecordId(dealId)) return { error: 'We can’t find that draft. Refresh the page to get the latest one.' }
  const parsed = draftEditSchema.safeParse({ subject, content })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the draft' }

  const supabase = await createClient()
  const { data: message } = await supabase
    .from('messages')
    .select('subject, content, athlete_edited, direction, sent_at')
    .eq('id', messageId)
    .eq('deal_id', dealId)
    .maybeSingle()
  if (!message || message.direction !== 'outbound_draft') return { error: 'We can’t find that draft. Refresh the page to get the latest one.' }
  if (message.sent_at !== null) return { error: 'You already sent this one, so it can’t be edited. When they reply, paste it here for your next draft.' }

  const update = draftEditUpdate(message, parsed.data)
  if (!update) return {}
  const { error } = await supabase.from('messages').update(update).eq('id', messageId)
  if (error) return { error: saveFailed(error, 'saveDraftEdits', NOT_SAVED) }
  revalidatePath(`/deals/${dealId}`)
  return {}
}

// The athlete confirms they clicked send in their own email client. The app
// never sends anything itself — this only records what already happened.
export async function markSent(dealId: string, messageId: string): Promise<{ error?: string }> {
  if (!isRecordId(dealId)) return { error: DEAL_NOT_FOUND }
  if (!isRecordId(messageId)) return { error: 'We can’t find that draft. Refresh the page to get the latest one.' }
  const { supabase, user } = await requireUser()

  const [{ data: deal }, { data: messages }] = await Promise.all([
    supabase.from('deals').select('brand_id, status').eq('id', dealId).maybeSingle(),
    supabase
      .from('messages')
      .select('id, direction, sent_at')
      .eq('deal_id', dealId)
      .order('created_at', { ascending: true }),
  ])
  if (!deal) return { error: DEAL_NOT_FOUND }
  const thread = messages ?? []
  if (!canMarkSent(thread, messageId)) {
    // A double click or a stale tab: it's already recorded as sent.
    if (thread.some((m) => m.id === messageId && m.sent_at !== null)) return {}
    return { error: 'This page is out of date. Refresh it to see where this deal stands.' }
  }

  const now = new Date().toISOString()
  // This draft is now history, not an editable draft.
  const { error: messageError } = await supabase
    .from('messages')
    .update({ sent_at: now })
    .eq('id', messageId)
    .is('sent_at', null)
  if (messageError) return { error: saveFailed(messageError, 'markSent') }

  const newStatus = nextDealStatus(deal.status, 'marked_sent')
  // Starts (or, after a follow-up, restarts) the "did you hear back?" clock.
  const sentAt = newStatus === 'sent' ? { sent_at: now } : {}
  const { error } = await supabase
    .from('deals')
    .update({ status: newStatus, ...sentAt })
    .eq('id', dealId)
  if (error) return { error: saveFailed(error, 'markSent') }

  await supabase
    .from('brand_matches')
    .update({ status: 'contacted' })
    .eq('athlete_id', user.id)
    .eq('brand_id', deal.brand_id)
  trackStatusChange(user.id, dealId, deal.status, newStatus)
  revalidatePath(`/deals/${dealId}`)
  return {}
}

export async function saveBrandReply(
  dealId: string,
  content: string,
): Promise<{ error?: string }> {
  if (!isRecordId(dealId)) return { error: DEAL_NOT_FOUND }
  const parsed = brandReplySchema.safeParse(content)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the reply' }
  const trimmed = parsed.data

  const { supabase, user } = await requireUser()
  const { data: deal } = await supabase.from('deals').select('status').eq('id', dealId).maybeSingle()
  if (!deal) return { error: DEAL_NOT_FOUND }

  const { error } = await supabase.from('messages').insert({
    deal_id: dealId,
    direction: 'inbound_pasted',
    content: trimmed,
  })
  if (error) return { error: saveFailed(error, 'saveBrandReply', NOT_SAVED) }
  const status = nextDealStatus(deal.status, 'reply_pasted')
  await supabase.from('deals').update({ status }).eq('id', dealId).eq('status', deal.status)
  after(() => track('reply_pasted', user.id, { deal_id: dealId }))
  trackStatusChange(user.id, dealId, deal.status, status)
  revalidatePath(`/deals/${dealId}`)
  return {}
}

export async function setDealStatus(
  dealId: string,
  status: 'agreed' | 'closed' | 'dead',
): Promise<{ error?: string }> {
  if (!isRecordId(dealId)) return { error: DEAL_NOT_FOUND }
  if (!dealOutcomeSchema.safeParse(status).success) return { error: 'That didn’t work. Refresh the page and try again.' }
  const { supabase, user } = await requireUser()
  const { data: deal } = await supabase.from('deals').select('status').eq('id', dealId).maybeSingle()
  if (!deal) return { error: DEAL_NOT_FOUND }

  const newStatus = nextDealStatus(deal.status, status)
  const { error } = await supabase.from('deals').update({ status: newStatus }).eq('id', dealId)
  if (error) return { error: saveFailed(error, 'setDealStatus') }
  trackStatusChange(user.id, dealId, deal.status, newStatus)
  revalidatePath(`/deals/${dealId}`)
  revalidatePath('/dashboard')
  return {}
}

// "Not yet" from the dashboard prompt: draft a short nudge for the athlete to
// send themselves via mailto, same as outreach. The deal stays `sent`.
export async function generateFollowUpDraft(dealId: string): Promise<{ error?: string }> {
  const ctx = await loadDealContext(dealId)
  if ('error' in ctx) return { error: ctx.error }
  if (!needsFollowUp({ ...ctx.deal, messages: ctx.messages }, new Date())) {
    return { error: 'This one doesn’t need a follow-up right now. Check Home for your next move.' }
  }

  let draft
  try {
    draft = await drafting(ctx.athleteId, () =>
      draftFollowUpEmail({
        profile: ctx.profile,
        interview: ctx.interview,
        brand: ctx.brand,
        thread: ctx.messages,
      }),
    )
  } catch (e) {
    return { error: draftingError(e, 'generateFollowUpDraft') }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('messages').insert({
    deal_id: dealId,
    direction: 'outbound_draft',
    subject: draft.subject,
    content: draft.body,
  })
  if (error) return { error: saveFailed(error, 'generateFollowUpDraft', DRAFTING_FAILED) }
  after(() =>
    track('follow_up_draft_generated', ctx.athleteId, {
      deal_id: dealId,
      voice_profile: ctx.interview.voice_profile !== null,
    }),
  )
  revalidatePath('/dashboard')
  redirect(`/deals/${dealId}`)
}

// Analytics only: the athlete took a draft to their own email (Gmail compose,
// mailto, or copy). The app still sends nothing — the athlete presses send there.
export async function recordDraftHandoff(
  dealId: string,
  kind: DraftKind,
  method: HandoffMethod,
): Promise<void> {
  if (
    !isRecordId(dealId) ||
    !draftKindSchema.safeParse(kind).success ||
    !handoffMethodSchema.safeParse(method).success
  ) {
    return
  }
  const { supabase, user } = await requireUser()
  const { data: deal } = await supabase.from('deals').select('id').eq('id', dealId).maybeSingle()
  if (!deal) return
  after(() => track('mailto_clicked', user.id, { deal_id: dealId, kind, method }))
}

// "Try another version": redraft the active draft with a different angle. The
// replaced version (and any edits to it) is kept in previous_versions.
export async function regenerateDraft(dealId: string, messageId: string): Promise<{ error?: string }> {
  const ctx = await loadDealContext(dealId)
  if ('error' in ctx) return { error: ctx.error }

  const current = activeDraft(ctx.messages)
  if (!current || current.id !== messageId) {
    return { error: 'This page is out of date. Refresh it to see your latest draft.' }
  }
  const before = ctx.messages.slice(0, -1)
  const kind = draftKind(before)
  const shared = {
    profile: ctx.profile,
    interview: ctx.interview,
    brand: ctx.brand,
    previousDraft: { subject: current.subject ?? '', body: current.content },
  }

  let draft
  try {
    draft = await drafting(ctx.athleteId, () =>
      kind === 'outreach'
        ? draftOutreachEmail({ ...shared, fitReason: ctx.fitReason })
        : kind === 'counter'
          ? draftCounterEmail({ ...shared, thread: before, agreed: isPastAgreement(ctx.dealStatus) })
          : draftFollowUpEmail({ ...shared, thread: before }),
    )
  } catch (e) {
    return { error: draftingError(e, 'regenerateDraft') }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('messages')
    .update(regeneratedDraftUpdate(current, { subject: draft.subject, content: draft.body }, new Date()))
    .eq('id', messageId)
  if (error) return { error: saveFailed(error, 'regenerateDraft', DRAFTING_FAILED) }
  after(() => track('draft_regenerated', ctx.athleteId, { deal_id: dealId, kind }))
  revalidatePath(`/deals/${dealId}`)
  return {}
}
