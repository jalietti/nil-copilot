import { describe, expect, it } from 'vitest'
import { dealComplianceCheck } from '@/lib/deal-compliance'

const LIVE_STATUSES = ['reply_received', 'negotiating', 'agreed'] as const

describe('dealComplianceCheck', () => {
  it('shows every step and the disclaimer once a deal is live', () => {
    for (const status of LIVE_STATUSES) {
      const check = dealComplianceCheck(status, true)!
      expect(check.steps.map((step) => step.id)).toEqual(['school', 'conflicts', 'reporting', 'disclosure', 'taxes'])
      expect(check.disclaimer).toMatch(/not legal or tax advice/)
      expect(check.disclaimer).toMatch(/compliance office/)
    }
  })

  it('stays quiet before a brand replies and after the deal ends', () => {
    for (const status of ['draft', 'sent', 'closed', 'dead'] as const) {
      expect(dealComplianceCheck(status, true)).toBeNull()
    }
  })

  it('is about agreeing until the deal is agreed, then about starting', () => {
    expect(dealComplianceCheck('reply_received', true)).toMatchObject({ agreed: false, heading: 'Before you say yes' })
    expect(dealComplianceCheck('negotiating', true)).toMatchObject({ agreed: false, heading: 'Before you say yes' })
    expect(dealComplianceCheck('agreed', true)).toMatchObject({ agreed: true, heading: 'Before you start' })
  })

  it('leads with the school before agreement, and catches anyone who skipped it after', () => {
    expect(dealComplianceCheck('negotiating', true)!.steps[0].title).toMatch(/before you agree/)
    expect(dealComplianceCheck('agreed', true)!.steps[0].title).toMatch(/now if you haven/)
  })

  it('states the reporting rule as conditional on Division I, with its threshold and deadline', () => {
    const reporting = dealComplianceCheck('agreed', true)!.steps.find((step) => step.id === 'reporting')!
    expect(reporting.title).toMatch(/If you.re Division I/)
    expect(reporting.body).toMatch(/\$600/)
    expect(reporting.body).toMatch(/five business days/)
    expect(reporting.body).toMatch(/cleared/)
  })

  it('links only to official https sources', () => {
    const links = LIVE_STATUSES.flatMap((s) => dealComplianceCheck(s, true)!.steps).flatMap((step) => step.link ?? [])
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      expect(['nilgo.com', 'www.ftc.gov', 'www.irs.gov']).toContain(new URL(link.href).hostname)
      expect(link.href).toMatch(/^https:/)
    }
  })

  it('leaves the school rules out for someone who doesn’t play for a school', () => {
    for (const status of LIVE_STATUSES) {
      const check = dealComplianceCheck(status, false)!
      expect(check.steps.map((step) => step.id)).toEqual(['terms', 'disclosure', 'taxes'])
      expect(check.disclaimer).toMatch(/not legal or tax advice/)
    }
    expect(dealComplianceCheck('sent', false)).toBeNull()
  })
})
