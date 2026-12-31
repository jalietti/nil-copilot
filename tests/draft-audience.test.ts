import { describe, expect, it } from 'vitest'
import { buildCounterPrompt, buildFollowUpPrompt, buildOutreachPrompt, threadAsText } from '@/lib/draft-email'
import type { Brand, Interview, Profile } from '@/lib/supabase/types'

const interview = {
  interests: ['trail running'],
  brands_used: [],
  deal_preferences: { low: 'product_only', mid: 'product_only', high: 'payment_required' },
  voice_profile: null,
} as unknown as Interview
const brand = { name: 'Reef', domain: 'reef.test', description: null } as Brand
const thread = [{ direction: 'outbound_draft' as const, subject: 's', content: 'first email' }]

function prompts(profile: Profile) {
  const base = { profile, interview, brand }
  return [
    buildOutreachPrompt({ ...base, fitReason: 'fits' }),
    buildFollowUpPrompt({ ...base, thread }),
    buildCounterPrompt({ ...base, thread }),
    buildCounterPrompt({ ...base, thread, agreed: true }),
  ]
}

describe('who a draft is written for', () => {
  it('never tells the drafter that someone without a school has one', () => {
    for (const prompt of prompts({ full_name: 'Sam', school: null, division: null, sport: null } as Profile)) {
      expect(prompt).toContain('Not a school athlete')
      expect(prompt).not.toMatch(/their school|from a student-athlete|the student-athlete's|20-year-old|School:/)
    }
  })

  it('keeps the school rules for a school athlete', () => {
    const [outreach, , counter, agreed] = prompts({
      full_name: 'Maya',
      school: 'State',
      division: 'D1',
      sport: 'Rowing',
    } as Profile)
    expect(outreach).toContain('student-athlete')
    expect(counter).toContain('check with their school before confirming')
    expect(agreed).toContain('check those with their school first')
  })
})

describe('what a draft may claim', () => {
  const profile = { full_name: 'Sam', school: null, division: null, sport: 'running' } as Profile

  it('holds every kind of email to the facts, above voice and length', () => {
    for (const prompt of prompts(profile)) {
      expect(prompt).toContain('Only true claims — this beats every other instruction here')
      // These used to ask for a memory or a habit nobody had given us.
      expect(prompt).not.toMatch(/moment, product, or memory|they actually use\/love/)
    }
  })

  it('never takes back what the athlete already told the brand', () => {
    for (const prompt of prompts(profile)) {
      expect(prompt).toContain('never correct, take back or cast doubt on it')
    }
  })

  it('does not let another version inherit what an earlier draft made up', () => {
    const prompt = buildOutreachPrompt({
      profile,
      interview,
      brand,
      fitReason: 'fits',
      previousDraft: { subject: 's', body: 'I have used Reef for years.' },
    })
    expect(prompt).toContain('It is not a source of facts')
  })
})

describe('threadAsText', () => {
  const message = (content: string) => ({ direction: 'inbound_pasted' as const, subject: null, content })

  it('keeps a normal thread whole, oldest first', () => {
    const text = threadAsText([message('one'), message('two')])
    expect(text.indexOf('one')).toBeLessThan(text.indexOf('two'))
    expect(text).not.toContain('left out')
  })

  it('drops the oldest messages from a very long thread and says so', () => {
    const text = threadAsText([message('OLDEST'), message('x'.repeat(39_000)), message('y'.repeat(20_000))])
    expect(text).not.toContain('OLDEST')
    expect(text).toContain('(earlier messages left out)')
    expect(text).toContain('y'.repeat(20_000))
  })
})
