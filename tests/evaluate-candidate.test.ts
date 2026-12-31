import { beforeEach, describe, expect, it, vi } from 'vitest'

const create = vi.hoisted(() => vi.fn())
const extract = vi.hoisted(() => vi.fn())
vi.mock('@/lib/anthropic', async (original) => ({
  ...(await original<typeof import('@/lib/anthropic')>()),
  createAnthropicClient: () => ({ messages: { create } }),
}))
vi.mock('@/lib/tavily', () => ({ tavilyExtractWithWww: extract }))

import { evaluateCandidate } from '@/lib/discovery-research'

const athlete = { interests: ['climbing'], values: ['clean products'], industries: [] }

// A shop homepage: a menu of long product links before anything about the brand.
const menu = Array.from({ length: 200 }, (_, i) => `[Bar ${i}](https://bars.test/products/${'x'.repeat(100)}${i})`).join('\n')
const page = `${menu}\n\nNo artificial ingredients. [Email us](mailto:hello@bars.test)`

beforeEach(() => {
  extract.mockResolvedValue([{ url: 'https://bars.test', raw_content: page }])
  create.mockResolvedValue({
    stop_reason: 'end_turn',
    content: [{
      type: 'text',
      text: JSON.stringify({
        is_real_brand: true, name: 'Bars', description: '', categories: [], contact_email: null,
        fit_reason: 'Clean bars.', good_fit: true,
        wants: [{ number: 1, verdict: 'fits', proof: 'No artificial ingredients' }],
      }),
    }],
  })
})

describe('evaluateCandidate', () => {
  it('reads past a long menu of links, and stores the verdict with its proof', async () => {
    const result = await evaluateCandidate('https://bars.test', athlete, 'climbing')
    expect(create.mock.calls[0][0].messages[0].content).toContain('No artificial ingredients')
    expect(result?.verdicts).toEqual([
      { want: 'clean products', verdict: 'fits', proof: 'No artificial ingredients' },
    ])
  })

  it('still finds an email that is only in a link', async () => {
    const result = await evaluateCandidate('https://bars.test', athlete, 'climbing')
    expect(result?.pageEmails).toContain('hello@bars.test')
  })
})
