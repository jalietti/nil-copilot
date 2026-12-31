import { describe, expect, it } from 'vitest'
import { dealVisaReminder, getVisaGuidance } from '@/lib/visa-guidance'

describe('getVisaGuidance', () => {
  it('gives real guidance, not silence, for every visa-affected status', () => {
    for (const status of ['f1_visa', 'other_visa', 'prefer_not_to_say'] as const) {
      const guidance = getVisaGuidance(status)
      expect(guidance).not.toBeNull()
      expect(guidance!.headline.length).toBeGreaterThan(0)
      expect(guidance!.points.length).toBeGreaterThan(0)
      expect(guidance!.disclaimer).toContain('not legal or immigration advice')
      expect(guidance!.disclaimer).toMatch(/DSO|international student office/)
    }
  })

  it('points F-1 students at their DSO before any deal', () => {
    const guidance = getVisaGuidance('f1_visa')!
    expect(guidance.points.join(' ')).toMatch(/DSO|immigration attorney/)
  })

  it('never says NIL, since most visa rules apply to people who don’t play for a school too', () => {
    for (const status of ['f1_visa', 'other_visa', 'prefer_not_to_say'] as const) {
      expect(JSON.stringify(getVisaGuidance(status))).not.toMatch(/\bNIL\b|athlete/)
    }
  })

  it('returns null for statuses with no immigration restriction', () => {
    expect(getVisaGuidance('us_citizen')).toBeNull()
    expect(getVisaGuidance('permanent_resident')).toBeNull()
  })
})

describe('dealVisaReminder', () => {
  it('reminds F-1 and other-visa athletes once a deal is live, with the disclaimer', () => {
    for (const status of ['f1_visa', 'other_visa'] as const) {
      for (const deal of ['reply_received', 'negotiating', 'agreed'] as const) {
        const reminder = dealVisaReminder(status, deal)
        expect(reminder?.message).toMatch(/DSO/)
        expect(reminder?.disclaimer).toMatch(/not legal or immigration advice/)
      }
    }
  })

  it('tells the athlete to see their DSO exactly once', () => {
    const reminder = dealVisaReminder('f1_visa', 'negotiating')!
    expect(reminder.message).toMatch(/Designated School Official \(DSO\)/)
    expect(reminder.disclaimer).not.toMatch(/DSO|Designated School Official|international student office/)
  })

  it('stays quiet before anything is on the table, after it ends, and for other statuses', () => {
    expect(dealVisaReminder('f1_visa', 'draft')).toBeNull()
    expect(dealVisaReminder('f1_visa', 'sent')).toBeNull()
    expect(dealVisaReminder('f1_visa', 'dead')).toBeNull()
    for (const status of ['us_citizen', 'permanent_resident', 'prefer_not_to_say'] as const) {
      expect(dealVisaReminder(status, 'negotiating')).toBeNull()
    }
    expect(dealVisaReminder(null, 'negotiating')).toBeNull()
  })
})
