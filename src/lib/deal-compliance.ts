import type { DealStatus } from './supabase/types'

// The "before you say yes" check on a deal: the school, team, reporting and
// disclosure steps that can cost an athlete their eligibility if missed.
// Informational only, like the visa reminder: it never blocks anything, and
// applies to every athlete, so it sits below the visa note, never replaces it.
//
// Rules checked 2026-12-09:
// - School disclosure and team conflicts: California Education Code 67456(e).
// - Reporting: NIL Go (College Sports Commission), Division I only. Division is
//   optional free text on the profile, so the step is worded as a condition
//   rather than hidden based on a guess.
// - Post labels: FTC, "Disclosures 101 for Social Media Influencers".

export interface ComplianceStep {
  id: 'school' | 'conflicts' | 'reporting' | 'disclosure'
  title: string
  body: string
  link?: { label: string; href: string }
}

export interface ComplianceCheck {
  agreed: boolean
  heading: string
  steps: ComplianceStep[]
  disclaimer: string
}

const DISCLAIMER =
  'General information, not legal advice. Your school’s compliance office has the final say.'

const COMMON_STEPS: ComplianceStep[] = [
  {
    id: 'conflicts',
    title: 'Check for conflicts with your team',
    body: 'Ask whether your team contract or a team sponsor rules this brand out, and whether you can wear school logos in your posts.',
  },
  {
    id: 'reporting',
    title: 'If you’re Division I, check whether to report it',
    body: 'Outside deals that total $600 or more go on NIL Go within five business days of agreeing. Wait until yours is cleared before you start. Ask compliance how free product counts.',
    link: { label: 'Open NIL Go', href: 'https://nilgo.com/' },
  },
  {
    id: 'disclosure',
    title: 'Label your posts',
    body: 'Say it’s an ad where people can’t miss it. That includes posts about free or discounted product, not just paid ones.',
    link: {
      label: 'Read the FTC’s guide',
      href: 'https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers',
    },
  },
]

const SCHOOL_BODY =
  'Email your compliance office the terms. Many schools approve deals in advance, and California law requires athletes at California schools to disclose their NIL contracts.'

const LIVE_STATUSES: ReadonlySet<DealStatus> = new Set(['reply_received', 'negotiating', 'agreed'])

export function dealComplianceCheck(status: DealStatus): ComplianceCheck | null {
  if (!LIVE_STATUSES.has(status)) return null
  const agreed = status === 'agreed'
  const schoolStep: ComplianceStep = {
    id: 'school',
    title: agreed ? 'Tell your school now if you haven’t yet' : 'Tell your school before you agree',
    body: SCHOOL_BODY,
  }
  return {
    agreed,
    heading: agreed ? 'Before you start' : 'Before you say yes',
    steps: [schoolStep, ...COMMON_STEPS],
    disclaimer: DISCLAIMER,
  }
}
