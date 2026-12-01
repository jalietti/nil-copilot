'use client'

import { useEffect, useRef, useState } from 'react'
import { isUnsentFirstDraft, pasteMode } from '@/lib/deal-thread'
import type { DealStatus, Message } from '@/lib/supabase/types'
import { Button, textareaClass } from '@/components/ui'
import { saveBrandReply } from './actions'
import type { RunAction } from './deal-types'

interface ReplyPasteProps {
  dealId: string
  dealStatus: DealStatus
  brandName: string
  messages: Message[]
  pending: boolean
  run: RunAction
}

// "Paste their reply": open while the athlete is waiting on the brand,
// otherwise folded behind a text button (see pasteMode).
export function ReplyPaste({
  dealId,
  dealStatus,
  brandName,
  messages,
  pending,
  run,
}: ReplyPasteProps) {
  const [pasteOpen, setPasteOpen] = useState(false)
  const [reply, setReply] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const mode = pasteMode(messages, dealStatus, pasteOpen)

  // Opening the folded paste box moves focus into it.
  useEffect(() => {
    if (pasteOpen) textareaRef.current?.focus()
  }, [pasteOpen])

  if (mode === 'hidden') return null

  if (mode === 'folded') {
    return (
      // Same #reply anchor as the open box, so the dashboard's "They replied"
      // link lands here even while a draft keeps the box folded.
      <div id="reply" className="flex scroll-mt-6 flex-col items-start gap-1">
        {isUnsentFirstDraft(messages) && (
          <p className="text-[13px] text-muted">
            Sent it from your email already? Paste their reply.
          </p>
        )}
        <Button variant="text" onClick={() => setPasteOpen(true)}>
          Paste a new reply
        </Button>
      </div>
    )
  }

  return (
    <section id="reply" className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
        <span>Got a reply from {brandName}?</span>
        <span className="text-[13px] leading-snug font-normal text-muted">
          Paste their reply exactly as you got it.
        </span>
        <textarea
          ref={textareaRef}
          rows={5}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          className={textareaClass}
        />
      </label>
      <div className="flex flex-wrap items-center gap-x-6">
        <Button
          variant="secondary"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const result = await saveBrandReply(dealId, reply)
              if (!result.error) {
                setReply('')
                setPasteOpen(false)
              }
              return result
            })
          }
        >
          Save reply
        </Button>
        {pasteOpen && (
          <Button variant="text" onClick={() => setPasteOpen(false)}>
            Cancel
          </Button>
        )}
      </div>
    </section>
  )
}
