import * as Sentry from '@sentry/nextjs'
import { SENTRY_DATA_COLLECTION, scrubSentryEvent } from './scrub'

// Shared Sentry setup for client, server, and edge. Errors only (tracing off,
// no replay). Without NEXT_PUBLIC_SENTRY_DSN (local dev, tests) nothing is
// initialized and every Sentry call is a no-op.
export function initSentry(): void {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) return
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    dataCollection: SENTRY_DATA_COLLECTION,
    tracesSampleRate: 0,
    beforeSend: scrubSentryEvent,
  })
}

// Anthropic's error envelope for a missing, revoked or mistyped API key.
// Duck-typed so this shared (client + server) module doesn't bundle the SDK.
function isRejectedAnthropicKey(error: unknown): boolean {
  const body = (error as { error?: { error?: { type?: unknown } } } | null)?.error
  return body?.error?.type === 'authentication_error'
}

// For errors the app catches and turns into a friendly message — those never
// reach Next's onRequestError, so they'd otherwise be invisible. Tags must be
// ids or enums, never user content.
export function reportError(error: unknown, tags: Record<string, string>): void {
  // A rejected key fails every athlete's call until someone replaces it, so
  // it gets its own level and tag for a Sentry alert rule to page on, and one
  // fingerprint so an outage is one issue, not one per action that hit it.
  if (isRejectedAnthropicKey(error)) {
    Sentry.captureException(error, {
      level: 'fatal',
      tags: { ...tags, failure: 'provider_auth' },
      fingerprint: ['provider_auth', 'anthropic'],
    })
  } else {
    Sentry.captureException(error, { tags })
  }
  // Without a DSN (local dev, previews) Sentry drops everything, which would
  // leave the friendly "try again" message as the only trace.
  if (!Sentry.isInitialized()) console.error(error, tags)
}

// Serverless steps (Inngest on Vercel) can freeze as soon as they return, so
// a step that reports an error and carries on must flush before returning.
export async function flushErrors(): Promise<void> {
  await Sentry.flush(2000)
}
