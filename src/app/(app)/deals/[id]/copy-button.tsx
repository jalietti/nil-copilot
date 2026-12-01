'use client'

import { useEffect, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui'
import { CheckIcon, CopyIcon } from '@/components/icons'

type CopyState = 'idle' | 'copied' | 'failed'

const RESET_MS = 2000

interface CopyButtonProps {
  text: string
  label: string
  // Shorter idle label for phones, where the button shares a row.
  compactLabel?: string
  // Icon-only buttons show `label` to screen readers and as a tooltip.
  iconOnly?: boolean
  className?: string
  onCopied?: () => void
}

export function CopyButton({
  text,
  label,
  compactLabel,
  iconOnly = false,
  className = '',
  onCopied,
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    let next: CopyState = 'copied'
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Clipboard can be blocked by browser permissions; tell the athlete
      // rather than letting them paste something stale.
      next = 'failed'
    }
    setState(next)
    if (next === 'copied') onCopied?.()
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), RESET_MS)
  }

  const shown = state === 'copied' ? 'Copied' : state === 'failed' ? "Couldn't copy" : label
  const icon = state === 'copied' ? <CheckIcon size={16} /> : <CopyIcon size={16} />

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={copy}
        aria-label={shown}
        title={shown}
        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full text-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-ink ${className}`}
      >
        {icon}
        {/* Screen readers don't announce aria-label changes; this they do. */}
        <span className="sr-only" aria-live="polite">
          {state === 'idle' ? '' : shown}
        </span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={buttonClass({ variant: 'secondary', size: 'lg', className })}
    >
      {icon}
      <span aria-live="polite">
        {state === 'idle' && compactLabel ? (
          <>
            <span className="md:hidden">{compactLabel}</span>
            <span className="max-md:hidden">{label}</span>
          </>
        ) : (
          shown
        )}
      </span>
    </button>
  )
}
