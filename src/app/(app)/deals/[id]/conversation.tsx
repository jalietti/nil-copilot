'use client'

import { useState } from 'react'
import { isSent } from '@/lib/deal-thread'
import type { Message } from '@/lib/supabase/types'
import { Button } from '@/components/ui'

function shortDate(message: Message) {
  return new Date(message.sent_at ?? message.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

function TimelineItem({ message, brandName }: { message: Message; brandName: string }) {
  const outbound = message.direction === 'outbound_draft'
  const date = shortDate(message)
  // An outbound draft the athlete never confirmed sending isn't labeled
  // "Sent": the app only knows what the athlete told it.
  const when = !outbound
    ? `Pasted ${date}`
    : isSent(message)
      ? `Sent ${date}`
      : `Drafted ${date} · not marked sent`
  return (
    <li className="relative pb-8 last:pb-2">
      <span
        aria-hidden="true"
        className={`absolute top-1.5 -left-[27px] size-[9px] rounded-full ${outbound ? 'bg-ink' : 'bg-wait'}`}
      />
      <div className="flex flex-wrap justify-between gap-x-3 text-[13px] text-subtle">
        <span>
          <strong className="font-semibold text-ink">{outbound ? 'You' : brandName}</strong>
          {outbound ? '' : ' · pasted by you'}
        </span>
        <span className="tabular-nums">{when}</span>
      </div>
      {message.subject && <p className="mt-1.5 font-semibold text-ink">{message.subject}</p>}
      <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-wrap text-muted">
        {message.content}
      </p>
    </li>
  )
}

interface ConversationProps {
  brandName: string
  priorMessages: Message[]
  hasActiveDraft: boolean
}

// Read-only history. Pasting a reply lives with the next move, in the
// draft sheet (ReplyPaste).
export function Conversation({ brandName, priorMessages, hasActiveDraft }: ConversationProps) {
  const [expanded, setExpanded] = useState(false)

  // Phones lead with their latest reply as a pull quote while a counter is
  // being drafted; the full timeline sits behind a disclosure.
  const latest = priorMessages.at(-1)
  const quote = hasActiveDraft && latest?.direction === 'inbound_pasted' ? latest : null

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {quote && (
        <section aria-labelledby="their-reply-h" className="border-t border-ink pt-3 md:hidden">
          <div className="flex items-baseline justify-between text-[13px]">
            <h2 id="their-reply-h" className="font-semibold">
              Their reply
            </h2>
            <span className="text-subtle tabular-nums">{shortDate(quote)}</span>
          </div>
          <blockquote className="body-serif mt-2 line-clamp-6 text-[19px] leading-[1.45]">
            &ldquo;{quote.content}&rdquo;
          </blockquote>
          <Button
            variant="text"
            className="mt-1"
            aria-expanded={expanded}
            aria-controls="conversation-list"
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? 'Hide conversation' : `Full conversation (${priorMessages.length})`}
          </Button>
        </section>
      )}

      <section
        aria-labelledby="conv-h"
        className={`${quote && !expanded ? 'hidden md:block' : ''}`}
      >
        <h2 id="conv-h" className="serif text-[26px] md:text-[30px]">
          The conversation
        </h2>
        {priorMessages.length > 0 ? (
          <ol id="conversation-list" className="mt-5 ml-1 border-l border-line pl-[22px]">
            {priorMessages.map((message) => (
              <TimelineItem key={message.id} message={message} brandName={brandName} />
            ))}
          </ol>
        ) : (
          <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-muted">
            Nothing sent yet. Once you send your email and they write back, their reply goes here.
          </p>
        )}
      </section>

    </div>
  )
}
