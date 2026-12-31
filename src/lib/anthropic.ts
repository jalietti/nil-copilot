import Anthropic from '@anthropic-ai/sdk'
import { reportError } from './observability/sentry'
import { recordUsage } from './usage'

// Writing for the athlete (drafts, voice, interview clean-up).
// claude-sonnet-5 per the approved v1 plan; override via env without a deploy.
export const COPILOT_MODEL = process.env.COPILOT_MODEL ?? 'claude-sonnet-5'

// Brand search: mostly reading web pages, so input tokens are nearly all of the
// cost. On identical pages Haiku made the same calls as Sonnet for ~1/18 the price.
export const DISCOVERY_MODEL = 'claude-haiku-5-5'

// Server-side only — the key must never reach client code.
export function createAnthropicClient() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
}

// Output cap for structured (JSON) copilot calls (the voice profile sets its own). The model may reason
// before answering, and that counts against max_tokens: at 1024 it sometimes
// used the whole budget thinking and returned no JSON at all. It's a ceiling,
// not a target — only tokens actually generated are billed.
export const COPILOT_MAX_TOKENS = 4096

// The text answer of a copilot call. A truncated answer is reported (it means
// COPILOT_MAX_TOKENS is too low for this call) rather than failing silently;
// callers still validate the JSON and fall back as before.
export function responseText(response: Anthropic.Message, call: string): string {
  recordUsage({
    provider: 'anthropic',
    operation: 'messages',
    call,
    model: response.model,
    input_tokens: response.usage?.input_tokens,
    output_tokens: response.usage?.output_tokens,
  })
  if (response.stop_reason === 'max_tokens') {
    reportError(new Error(`Copilot output truncated at max_tokens (${call})`), { call })
  }
  return response.content.find((block) => block.type === 'text')?.text ?? ''
}
