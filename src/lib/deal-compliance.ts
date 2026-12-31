import type { DealStatus } from './supabase/types'

// The "before you say yes" check on a deal: the school, team, reporting and
// disclosure steps that can cost an athlete their eligibility if missed, plus taxes.
// Informational only, like the visa reminder: it never blocks anything, and it
// sits below the visa note, never replaces it. School athletes get every step;
// anyone else gets the ones that apply to all paid or gifted posts.
//
// Rules checked 2026-12-30:
// - School disclosure and team conflicts: California Education Code 67456(e).
// - Reporting: NIL Go (College Sports Commission), Division I only. Division is
//   optional free text on the profile, so the step is worded as a condition
//   rather than hidden based on a guess.
//   Its 2026 changes raised which deals get a price review, not the $600 to report.
// - High school: NCAA name, image and likeness page. Athletes who go on to
//   Division I report earlier deals when they start there.
// - Taxes: IRS, self-employed tax center ($400 of net earnings means filing).
// - Post labels: FTC, "Disclosures 101 for Social Media Influencers".

export interface ComplianceStep {
  id: 'school' | 'terms' | 'conflicts' | 'reporting' | 'disclosure' | 'taxes'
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
  'General information, not legal or tax advice. Your school’s compliance office has the final say.'

const DISCLOSURE_STEP: ComplianceStep = {
  id: 'disclosure',
  title: 'Label your posts',
  body: 'Say it’s an ad where people can’t miss it. That includes posts about free or discounted product, not just paid ones.',
  link: {
    label: 'Read the FTC’s guide',
    href: 'https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers',
  },
}

const TAX_STEP: ComplianceStep = {
  id: 'taxes',
  title: 'Keep a record for taxes',
  body: 'Money you earn from posts is income, and product you get in exchange for posting usually counts too, even if nobody sends you a tax form. Write down what you got and what it’s worth.',
  link: {
    label: 'Read the IRS guide for self-employed people',
    href: 'https://www.irs.gov/businesses/small-businesses-self-employed/self-employed-individuals-tax-center',
  },
}

const SCHOOL_STEPS: ComplianceStep[] = [
  {
    id: 'conflicts',
    title: 'Check for conflicts with your team',
    body: 'Ask whether your team contract or a team sponsor rules this brand out, and whether you can wear school logos in your posts.',
  },
  {
    id: 'reporting',
    title: 'If you’re Division I or plan to be, check what to report',
    body: 'Outside deals that total $600 or more go on NIL Go within five business days of agreeing. Wait until yours is cleared before you start. Ask compliance how free product counts. If you’re in high school and plan to play Division I, keep your deal records: you may have to report them when you get there.',
    link: { label: 'Open NIL Go', href: 'https://nilgo.com/' },
  },
]

const SCHOOL_BODY =
  'Email your compliance office the terms. Many schools approve deals in advance, and California law requires athletes at California schools to disclose their NIL contracts.'

const LIVE_STATUSES: ReadonlySet<DealStatus> = new Set(['reply_received', 'negotiating', 'agreed'])

const TERMS_STEP: ComplianceStep = {
  id: 'terms',
  title: 'Get the terms in writing',
  body: 'Know what you’ll post, by when, what you’ll get for it, and how long the brand can use your photos and name. If you play for a school team, add your school on your account page to see the rules that apply to you.',
}

export function dealComplianceCheck(status: DealStatus, schoolAthlete: boolean): ComplianceCheck | null {
  if (!LIVE_STATUSES.has(status)) return null
  const agreed = status === 'agreed'
  if (!schoolAthlete) {
    return {
      agreed,
      heading: agreed ? 'Before you start' : 'Before you say yes',
      steps: [TERMS_STEP, DISCLOSURE_STEP, TAX_STEP],
      disclaimer: 'General information, not legal or tax advice.',
    }
  }
  const schoolStep: ComplianceStep = {
    id: 'school',
    title: agreed ? 'Tell your school now if you haven’t yet' : 'Tell your school before you agree',
    body: SCHOOL_BODY,
  }
  return {
    agreed,
    heading: agreed ? 'Before you start' : 'Before you say yes',
    steps: [schoolStep, ...SCHOOL_STEPS, DISCLOSURE_STEP, TAX_STEP],
    disclaimer: DISCLAIMER,
  }
}
