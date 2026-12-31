import { beforeEach, describe, expect, it, vi } from 'vitest'

const create = vi.fn()
vi.mock('@/lib/observability/sentry', () => ({ reportError: vi.fn() }))
vi.mock('@/lib/anthropic', async (original) => ({
  ...(await original<typeof import('@/lib/anthropic')>()),
  createAnthropicClient: () => ({ messages: { create } }),
}))

const { generateVoiceProfile } = await import('@/lib/voice-profile')

const input = {
  interests: ['running'],
  brands_used: [],
  what_matters: 'good gear',
  deal_preferences: { low: 'product_only', mid: 'product_only', high: 'payment_required' },
} as unknown as Parameters<typeof generateVoiceProfile>[0]

const PROFILE = 'They keep it short and plain, care about gear that works, and never oversell anything they say.'
const cutOff = { stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"voice_profile": "They' }] }
const good = { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ voice_profile: PROFILE }) }] }

describe('generateVoiceProfile', () => {
  beforeEach(() => create.mockReset())

  it('asks once when the first answer is usable', async () => {
    create.mockResolvedValueOnce(good)
    expect(await generateVoiceProfile(input)).toBe(PROFILE)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('tries again when the answer was cut off', async () => {
    create.mockResolvedValueOnce(cutOff).mockResolvedValueOnce(good)
    expect(await generateVoiceProfile(input)).toBe(PROFILE)
  })

  it('gives up after the second try, so a bad day costs two calls at most', async () => {
    create.mockResolvedValue(cutOff)
    expect(await generateVoiceProfile(input)).toBeNull()
    expect(create).toHaveBeenCalledTimes(2)
  })
})
