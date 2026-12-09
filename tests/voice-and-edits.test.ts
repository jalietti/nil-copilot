import { describe, expect, it } from 'vitest'
import { buildCounterPrompt, buildOutreachPrompt } from '@/lib/draft-email'
import { draftEditUpdate } from '@/lib/draft-edits'
import { voiceProfileSchema } from '@/lib/voice-profile'
import type { Brand, Interview, Profile } from '@/lib/supabase/types'

const VOICE =
  'Laid-back and dry, a little self-deprecating. Talks about the ocean more than the sport. ' +
  'Short sentences, no hype, and would rather sound like a teammate than a pitch.'

const profile = {
  full_name: 'Alex Rivera',
  school: 'State',
  division: 'D1',
  sport: 'Water polo',
  instagram_followers: 450,
  tiktok_followers: null,
  other_followers: null,
} as Profile

const interview = (voice_profile: string | null) =>
  ({
    interests: ['open water swimming'],
    brands_used: ['Hydro Flask'],
    deal_preferences: { low: 'product_only', mid: 'product_plus_payment', high: 'payment_required' },
    voice_profile,
  }) as unknown as Interview

const brand = { name: 'Project Reef', domain: 'projectreef.com', description: 'Reef-safe sunscreen' } as Brand
const thread = [{ direction: 'inbound_pasted' as const, subject: null, content: 'We can do $75.' }]

describe('voice profile injection', () => {
  it('adds the profile to both prompts, after the shared guardrails', () => {
    for (const prompt of [
      buildOutreachPrompt({ profile, interview: interview(VOICE), brand, fitReason: 'fits' }),
      buildCounterPrompt({ profile, interview: interview(VOICE), brand, thread }),
    ]) {
      expect(prompt).toContain(VOICE)
      expect(prompt).toContain('the rules win')
      // Shared house rules are still there, and come first.
      expect(prompt.indexOf('Warm ≠ gushing')).toBeGreaterThan(-1)
      expect(prompt.indexOf('Warm ≠ gushing')).toBeLessThan(prompt.indexOf(VOICE))
    }
  })

  it('falls back to exactly the shared-voice prompt when the profile is null', () => {
    const withNull = buildOutreachPrompt({ profile, interview: interview(null), brand, fitReason: 'fits' })
    expect(withNull).not.toContain("This athlete's own voice")
    expect(withNull).toContain('Warm ≠ gushing')
    expect(buildCounterPrompt({ profile, interview: interview(null), brand, thread })).not.toContain(
      "This athlete's own voice",
    )
  })

  it('rejects a too-short or missing generated profile', () => {
    expect(voiceProfileSchema.safeParse({ voice_profile: 'Chill.' }).success).toBe(false)
    expect(voiceProfileSchema.safeParse({}).success).toBe(false)
    expect(voiceProfileSchema.safeParse({ voice_profile: VOICE }).success).toBe(true)
  })
})

describe('counter drafts never accept a deal outright', () => {
  const args = { profile, interview: interview(null), brand, thread }
  const previousDraft = { subject: 'Re: hi', body: 'Sounds great.' }

  it('says yes in spirit but leaves the agreement until the school has checked', () => {
    for (const prompt of [buildCounterPrompt(args), buildCounterPrompt({ ...args, previousDraft })]) {
      expect(prompt).toContain('Never finalize the deal in this email')
      expect(prompt).toContain('check with their school before confirming')
      expect(prompt).not.toContain('accept')
    }
  })

  it('does not repeat the school line as news when the brand checks in', () => {
    expect(buildCounterPrompt(args)).toContain('If the thread already says they are checking')
  })

  it('still stops pushing for more when the offer already meets the preference', () => {
    expect(buildCounterPrompt(args)).toContain('do not push for more')
  })

  it('leaves first-touch outreach alone, where nothing is on the table yet', () => {
    expect(buildOutreachPrompt({ profile, interview: interview(null), brand, fitReason: 'fits' })).not.toContain(
      'check with their school',
    )
  })
})

describe('drafts on a deal that is already agreed', () => {
  const agreed = buildCounterPrompt({ profile, interview: interview(null), brand, thread, agreed: true })

  it('does not reopen the terms or say the athlete still has to confirm', () => {
    expect(agreed).toContain('already agreed')
    expect(agreed).toContain('Do not reopen the terms')
    expect(agreed).not.toContain('before confirming')
    expect(agreed).not.toContain('Anchor the ask')
  })

  it('still sends new terms past the school and never invents an approval', () => {
    expect(agreed).toContain('new or changed terms')
    expect(agreed).toContain('Never claim the school approved')
    expect(agreed).toContain('unless the athlete said so')
  })

  it('treats an earlier "checking with my school" line as out of date', () => {
    expect(agreed).toContain('that was before they agreed')
  })

  it('keeps the shared voice and no-invention rules', () => {
    expect(agreed).toContain('Warm ≠ gushing')
    expect(agreed).toContain('no invented facts')
  })
})

describe('draftEditUpdate (edit capture)', () => {
  const generated = { subject: 'Reef-safe + water polo', content: 'Generated body', athlete_edited: false }

  it('first edit keeps the generated text and sets the flag', () => {
    expect(draftEditUpdate(generated, { subject: 'Reef-safe + water polo', content: 'My body' })).toEqual({
      subject: 'Reef-safe + water polo',
      content: 'My body',
      athlete_edited: true,
      original_subject: 'Reef-safe + water polo',
      original_content: 'Generated body',
    })
  })

  it('later edits never overwrite the preserved original', () => {
    const edited = { subject: 'Reef-safe + water polo', content: 'My body', athlete_edited: true }
    const update = draftEditUpdate(edited, { subject: 'New subject', content: 'My body v2' })
    expect(update).toEqual({ subject: 'New subject', content: 'My body v2', athlete_edited: true })
    expect(update).not.toHaveProperty('original_content')
  })

  it('does nothing when nothing changed', () => {
    expect(draftEditUpdate(generated, { subject: generated.subject, content: generated.content })).toBeNull()
  })
})
