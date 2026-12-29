'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FieldError } from './ui'

// Cloudflare Turnstile: tells people from bots, usually without a puzzle.
// Supabase Auth checks the token on its own servers, so calling Supabase
// directly doesn't get around it. Without NEXT_PUBLIC_TURNSTILE_SITE_KEY (local
// development, tests) nothing loads and forms work as normal.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => boolean
    },
  ) => string
  remove: (id: string) => void
}

let script: Promise<TurnstileApi> | null = null

function loadTurnstile(): Promise<TurnstileApi> {
  script ??= new Promise<TurnstileApi>((resolve, reject) => {
    const tag = document.createElement('script')
    tag.src = SCRIPT_URL
    tag.onload = () => resolve((window as unknown as { turnstile: TurnstileApi }).turnstile)
    tag.onerror = () => {
      script = null
      reject(new Error('Turnstile failed to load'))
    }
    document.head.appendChild(tag)
  })
  return script
}

function Widget({ siteKey, onToken }: { siteKey: string; onToken: (token: string | undefined) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let remove: (() => void) | undefined
    let unmounted = false
    loadTurnstile()
      .then((turnstile) => {
        if (unmounted || !container.current) return
        const id = turnstile.render(container.current, {
          sitekey: siteKey,
          callback: (token) => {
            setFailed(false)
            onToken(token)
          },
          'expired-callback': () => onToken(undefined),
          'error-callback': () => {
            setFailed(true)
            return true
          },
        })
        remove = () => turnstile.remove(id)
      })
      .catch(() => setFailed(true))
    return () => {
      unmounted = true
      remove?.()
    }
  }, [siteKey, onToken])

  return (
    <div>
      {/* Room for the widget, so the button below doesn't jump. */}
      <div ref={container} className="min-h-[65px]" />
      {failed && (
        <FieldError>
          The bot check didn’t load. Turn off any ad blocker for this page, then reload it.
        </FieldError>
      )}
    </div>
  )
}

// `captcha` goes in the form. A token works once, so call `reset` after every
// attempt that leaves the visitor on the form.
export function useCaptcha(): {
  captcha: ReactNode
  captchaToken: string | undefined
  waiting: boolean
  reset: () => void
} {
  const [captchaToken, setCaptchaToken] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  return {
    captcha: SITE_KEY ? <Widget key={attempt} siteKey={SITE_KEY} onToken={setCaptchaToken} /> : null,
    captchaToken,
    waiting: !!SITE_KEY && !captchaToken,
    reset: () => {
      setCaptchaToken(undefined)
      setAttempt((n) => n + 1)
    },
  }
}
