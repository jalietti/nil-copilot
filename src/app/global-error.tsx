'use client'

import { useEffect } from 'react'
import { reportError } from '@/lib/observability/sentry'

// Only when the root layout itself fails, so no fonts or styles can be assumed.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError(error, { area: 'root-layout' }), [error])
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: 32, colorScheme: 'light dark' }}>
        <title>Something broke · Rookie Pitch</title>
        <main>
          <h1>Something broke.</h1>
          <p>That’s on us. Anything you’d already saved is still there.</p>
          <button type="button" onClick={() => retry()} style={{ font: 'inherit', padding: '12px 20px' }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
