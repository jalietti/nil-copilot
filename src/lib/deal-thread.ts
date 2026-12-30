import type { DealStatus, Message } from './supabase/types'

// Which message on a deal is the athlete's live draft. A draft stops being
// editable once the athlete confirms they sent it from their own email
// client ("Email sent" stamps sent_at) — the app never sends anything itself.

type ThreadMessage = Pick<Message, 'id' | 'direction' | 'sent_at'>

export function isSent(message: Pick<Message, 'direction' | 'sent_at'>): boolean {
  return message.direction === 'outbound_draft' && message.sent_at !== null
}

// The latest message, if it's an outbound draft the athlete hasn't sent yet.
export function activeDraft<T extends ThreadMessage>(messages: T[]): T | null {
  const last = messages.at(-1)
  return last && last.direction === 'outbound_draft' && last.sent_at === null ? last : null
}

// Changes when "Try another version" rewrites the draft, which keeps its id.
export function draftVersionKey(draft: Pick<Message, 'id' | 'previous_versions'>): string {
  return `${draft.id}:${draft.previous_versions.length}`
}

// "Email sent" only applies to the live draft — not an earlier draft, an
// already-sent one (double click / stale tab), or a pasted brand reply.
export function canMarkSent(messages: ThreadMessage[], messageId: string): boolean {
  return activeDraft(messages)?.id === messageId
}

// How the "paste their reply" control shows on a deal.
// - hidden: nothing exists to reply to yet: no messages, or a first email not
//   marked sent. Marking it sent is the next move, and that opens the box.
// - open: the athlete's last email is sent and the deal is still live, so
//   waiting on the brand's reply is the whole page; or they asked to paste.
// - folded: something else is the next move (editing a draft, drafting a
//   response, or a deal that's agreed or over), so paste sits behind a text
//   button.
export type PasteMode = 'hidden' | 'folded' | 'open'

const FINISHED: readonly DealStatus[] = ['agreed', 'closed', 'dead']

export function isWaitingOnBrand(messages: ThreadMessage[], status: DealStatus): boolean {
  const last = messages.at(-1)
  return last !== undefined && isSent(last) && !FINISHED.includes(status)
}

export function pasteMode(
  messages: ThreadMessage[],
  status: DealStatus,
  pasteRequested: boolean,
): PasteMode {
  if (messages.length === 0 || (status === 'draft' && isUnsentFirstDraft(messages))) return 'hidden'
  if (pasteRequested || isWaitingOnBrand(messages, status)) return 'open'
  return 'folded'
}

// The first outreach draft, not yet marked sent.
export function isUnsentFirstDraft(messages: ThreadMessage[]): boolean {
  return messages.length === 1 && activeDraft(messages) !== null
}
