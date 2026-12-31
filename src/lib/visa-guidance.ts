import type { CitizenshipStatus, DealStatus } from './supabase/types'

export interface VisaGuidance {
  headline: string
  points: string[]
  disclaimer: string
}

const DISCLAIMER =
  'This is general information, not legal or immigration advice. Before accepting any brand deal, talk to your Designated School Official (DSO), your international student office, or an immigration attorney if you aren’t a student. Decisions here can affect your visa status.'

// Real guidance, not silence: people on a visa face immigration limits on
// brand deal income that citizens don't. Says "brand deal", not "NIL": anyone
// can sign up, and the limits don't depend on playing for a school.
export function getVisaGuidance(status: CitizenshipStatus): VisaGuidance | null {
  switch (status) {
    case 'f1_visa':
      return {
        headline: 'Brand deal income on an F-1 visa needs real care before you sign anything.',
        points: [
          'F-1 status generally does not permit off-campus work or self-employment in the US, and most brand deal work (posting sponsored content, appearances, endorsements) counts as work when performed on US soil.',
          'Some international students arrange brand deal work to be done outside the US (e.g. content created and deals executed while home in your country) — whether that works depends on your specific situation.',
          'Passive arrangements are treated differently from active promotion, and the lines are genuinely blurry — this is exactly what your DSO is for.',
          'Do not sign or perform any deal this copilot helps you draft until your DSO or an immigration attorney has confirmed it is safe for your status.',
        ],
        disclaimer: DISCLAIMER,
      }
    case 'other_visa':
      return {
        headline: 'Your visa type determines whether you can accept brand deal income in the US.',
        points: [
          'Work authorization rules differ by visa category; brand deal work done in the US typically counts as work.',
          'Before pursuing any deal drafted here, confirm with your international student office or an immigration attorney that your visa permits it.',
        ],
        disclaimer: DISCLAIMER,
      }
    case 'prefer_not_to_say':
      return {
        headline: 'A note in case your status is relevant:',
        points: [
          'If you are in the US on a student or other visa, brand deal income can have serious immigration consequences. We recommend checking with your international student office or an immigration attorney before accepting any deal.',
        ],
        disclaimer: DISCLAIMER,
      }
    case 'us_citizen':
    case 'permanent_resident':
      return null
  }
}

// Shown on a deal once money or product is actually on the table, for
// people whose visa status can rule out brand deal income.
// Informational only: it never blocks anything and makes no claim about what
// is allowed — it points to the DSO, with the same disclaimer as onboarding.
const REMINDER_DISCLAIMER = 'General information, not legal or immigration advice.'
const REMINDER_STATUSES = new Set<CitizenshipStatus>(['f1_visa', 'other_visa'])
const REMINDER_DEAL_STATUSES = new Set<DealStatus>(['reply_received', 'negotiating', 'agreed'])

export interface DealVisaReminder {
  message: string
  disclaimer: string
}

export function dealVisaReminder(
  citizenship: CitizenshipStatus | null,
  dealStatus: DealStatus,
): DealVisaReminder | null {
  if (!citizenship || !REMINDER_STATUSES.has(citizenship)) return null
  if (!REMINDER_DEAL_STATUSES.has(dealStatus)) return null
  // The message already says "talk to your DSO", so the deal reminder's
  // disclaimer is only the not-legal-advice line: the instruction is said once.
  return {
    message:
      'Before you agree to or start this deal, check it with your Designated School Official (DSO) or international student office, or an immigration attorney if you aren’t a student. This work can affect your visa status.',
    disclaimer: REMINDER_DISCLAIMER,
  }
}
