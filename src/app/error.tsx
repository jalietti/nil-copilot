'use client'

import { useEffect } from 'react'
import { Button, Logo } from '@/components/ui'
import { reportError } from '@/lib/observability/sentry'

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError(error, { area: 'page' }), [error])
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1080px] flex-col px-5 py-3 sm:px-8 sm:py-5">
      <Logo />
      <main id="main" className="flex flex-1 flex-col items-start justify-center gap-6 pb-24">
        <h1 className="display text-[clamp(52px,10vw,96px)]">Something broke.</h1>
        <p className="body-serif text-[20px] text-muted">
          That’s on us, and we’ve been told about it. Anything you’d already saved is still there.
        </p>
        <Button size="lg" onClick={() => retry()}>
          Try again
        </Button>
      </main>
    </div>
  )
}
