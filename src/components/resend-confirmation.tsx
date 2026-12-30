'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useCaptcha } from '@/components/captcha'
import { CAPTCHA_FAILED } from '@/lib/auth-errors'
import { FieldError, buttonClass } from '@/components/ui'
import { CheckIcon } from '@/components/icons'

// Supabase's own wording is specific ("…after 43 seconds") where it can be;
// its hourly project-wide email cap needs a plainer explanation.
function resendErrorMessage(status: number | undefined, message: string): string {
  const wait = message.match(/after (\d+) seconds?/i)
  if (wait) {
    const seconds = Number(wait[1])
    return seconds <= 1
      ? 'Wait a moment and try again.'
      : `You can ask for another email in ${seconds} seconds. Check your spam folder while you wait.`
  }
  if (status === 429 || /rate limit/i.test(message)) {
    return 'We’ve hit our email limit for now. Check your spam folder for the first one, or ask again in an hour.'
  }
  return message
}

// Sends a fresh signup confirmation email, for anyone who lost the first one
// or whose link didn't work.
export function ResendConfirmation({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const { captcha, captchaToken, waiting, reset } = useCaptcha()

  async function resend() {
    if (!email.trim()) {
      setState('error')
      setMessage('Enter your email above first.')
      return
    }
    setState('sending')
    setMessage(null)
    const { error } = await createClient().auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${location.origin}/auth/callback`, captchaToken },
    })
    if (error) {
      setState('error')
      setMessage(
        error.code === 'captcha_failed' ? CAPTCHA_FAILED : resendErrorMessage(error.status, error.message),
      )
      reset()
      return
    }
    setState('sent')
  }

  return (
    <div className="flex flex-col gap-1">
      <div role="status">
        {state === 'sent' && (
          <p className="flex items-start gap-2 border-l-2 border-agreed bg-agreed-soft px-3 py-3 text-sm font-medium text-agreed">
            <CheckIcon size={16} className="mt-px shrink-0" />
            <span>Sent a new confirmation link to {email.trim()} — check your inbox and spam folder.</span>
          </p>
        )}
      </div>
      {state !== 'sent' && captcha}
      {state !== 'sent' && (
        <button
          type="button"
          onClick={resend}
          disabled={state === 'sending' || waiting}
          className={buttonClass({ variant: 'text', className: 'self-start' })}
        >
          {state === 'sending' ? 'Sending…' : 'Resend confirmation email'}
        </button>
      )}
      {message && <FieldError>{message}</FieldError>}
    </div>
  )
}
