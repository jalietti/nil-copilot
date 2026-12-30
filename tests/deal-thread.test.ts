import { describe, expect, it } from 'vitest'
import { activeDraft, canMarkSent, draftVersionKey, isSent, isUnsentFirstDraft, pasteMode } from '@/lib/deal-thread'
import type { MessageDirection } from '@/lib/supabase/types'

const SENT = '2026-10-01T12:00:00Z'
const msg = (id: string, direction: MessageDirection, sent_at: string | null = null) => ({
  id,
  direction,
  sent_at,
})

describe('activeDraft', () => {
  it('is null with no messages', () => {
    expect(activeDraft([])).toBeNull()
  })

  it('is the outreach draft before it is sent', () => {
    expect(activeDraft([msg('a', 'outbound_draft')])?.id).toBe('a')
  })

  it('is null once the outreach is marked sent (survives a reload)', () => {
    expect(activeDraft([msg('a', 'outbound_draft', SENT)])).toBeNull()
  })

  it('is null once a negotiating counter is marked sent', () => {
    const thread = [
      msg('a', 'outbound_draft', SENT),
      msg('b', 'inbound_pasted'),
      msg('c', 'outbound_draft', SENT),
    ]
    expect(activeDraft(thread)).toBeNull()
  })

  it('is the unsent counter after a pasted reply', () => {
    const thread = [
      msg('a', 'outbound_draft', SENT),
      msg('b', 'inbound_pasted'),
      msg('c', 'outbound_draft'),
    ]
    expect(activeDraft(thread)?.id).toBe('c')
  })

  it('is a new follow-up drafted after a sent outreach', () => {
    const thread = [msg('a', 'outbound_draft', SENT), msg('b', 'outbound_draft')]
    expect(activeDraft(thread)?.id).toBe('b')
  })

  it('is null when the latest message is a pasted reply', () => {
    expect(activeDraft([msg('a', 'outbound_draft'), msg('b', 'inbound_pasted')])).toBeNull()
  })
})

describe('draftVersionKey', () => {
  it('changes when the draft is rewritten in place', () => {
    const version = { subject: 's', content: 'c', athlete_edited: false, created_at: SENT, replaced_at: SENT }
    expect(draftVersionKey({ id: 'a', previous_versions: [] })).not.toBe(
      draftVersionKey({ id: 'a', previous_versions: [version] }),
    )
  })
})

describe('canMarkSent', () => {
  const thread = [
    msg('a', 'outbound_draft'),
    msg('b', 'inbound_pasted'),
    msg('c', 'outbound_draft'),
  ]

  it('allows the live draft', () => {
    expect(canMarkSent(thread, 'c')).toBe(true)
  })

  it('rejects an earlier, superseded draft', () => {
    expect(canMarkSent(thread, 'a')).toBe(false)
  })

  it('rejects a pasted brand reply', () => {
    expect(canMarkSent([msg('a', 'outbound_draft', SENT), msg('b', 'inbound_pasted')], 'b')).toBe(
      false,
    )
  })

  it('rejects a draft already marked sent (double click, stale tab)', () => {
    expect(canMarkSent([msg('a', 'outbound_draft', SENT)], 'a')).toBe(false)
  })

  it('rejects an unknown id', () => {
    expect(canMarkSent(thread, 'zzz')).toBe(false)
  })
})

describe('isSent', () => {
  it('is true only for a confirmed outbound draft', () => {
    expect(isSent(msg('a', 'outbound_draft', SENT))).toBe(true)
    expect(isSent(msg('a', 'outbound_draft'))).toBe(false)
    expect(isSent(msg('a', 'inbound_pasted'))).toBe(false)
  })
})

describe('pasteMode', () => {
  it('is hidden with no messages', () => {
    expect(pasteMode([], 'draft', false)).toBe('hidden')
  })

  it('is hidden until the first email is marked sent', () => {
    expect(pasteMode([msg('a', 'outbound_draft')], 'draft', false)).toBe('hidden')
  })

  // These deals have no "Email sent" step left in their way, so a reply to an
  // email the athlete never marked must still have somewhere to go.
  it.each(['agreed', 'dead'] as const)('stays reachable on a %s deal never marked sent', (status) => {
    const thread = [msg('a', 'outbound_draft')]
    expect(pasteMode(thread, status, false)).toBe('folded')
    expect(isUnsentFirstDraft(thread)).toBe(true)
  })

  it('is open while waiting on the brand after the first email', () => {
    const thread = [msg('a', 'outbound_draft', SENT)]
    expect(pasteMode(thread, 'sent', false)).toBe('open')
    expect(isUnsentFirstDraft(thread)).toBe(false)
  })

  it('is open while waiting on the brand after a sent counter', () => {
    const thread = [
      msg('a', 'outbound_draft', SENT),
      msg('b', 'inbound_pasted'),
      msg('c', 'outbound_draft', SENT),
    ]
    expect(pasteMode(thread, 'negotiating', false)).toBe('open')
  })

  it('is folded while a counter draft is live', () => {
    const thread = [
      msg('a', 'outbound_draft', SENT),
      msg('b', 'inbound_pasted'),
      msg('c', 'outbound_draft'),
    ]
    expect(pasteMode(thread, 'negotiating', false)).toBe('folded')
    expect(isUnsentFirstDraft(thread)).toBe(false)
  })

  it('is folded after a reply is pasted, since drafting a response is the next move', () => {
    const thread = [msg('a', 'outbound_draft', SENT), msg('b', 'inbound_pasted')]
    expect(pasteMode(thread, 'reply_received', false)).toBe('folded')
    expect(pasteMode(thread, 'reply_received', true)).toBe('open')
  })

  it.each(['agreed', 'closed', 'dead'] as const)('is folded on a %s deal', (status) => {
    const thread = [msg('a', 'outbound_draft', SENT)]
    expect(pasteMode(thread, status, false)).toBe('folded')
  })
})
