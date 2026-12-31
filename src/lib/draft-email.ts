import { z } from 'zod'
import { createAnthropicClient, COPILOT_MAX_TOKENS, COPILOT_MODEL, responseText } from './anthropic'
import {
  COMPENSATION_ASK_LABELS,
  followerTier,
  totalFollowers,
  type DealPreferences,
} from './deal-preferences'
import { displayFitReason } from './fit-reason'
import type { Brand, Interview, Message, Profile } from './supabase/types'

export const emailDraftSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(8000),
})

export type EmailDraft = z.infer<typeof emailDraftSchema>

const EMAIL_OUTPUT_CONFIG = {
  format: {
    type: 'json_schema' as const,
    schema: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        body: {
          type: 'string',
          description: 'Plain-text email body with real line breaks. No placeholders like [Name].',
        },
      },
      required: ['subject', 'body'],
      additionalProperties: false,
    },
  },
}

// What the athlete said matters and the values they want brands to share —
// real reasons a pitch can mention, never to be overstated.
function whatMattersLines(interview: Interview): string[] {
  const whatMatters = (interview.raw_answers as { what_matters?: string } | null)?.what_matters?.trim()
  return [
    ...(whatMatters ? [`What matters to them in a partnership (their words): ${JSON.stringify(whatMatters)}`] : []),
    ...(interview.values?.length ? [`Values they want brands to share: ${JSON.stringify(interview.values)}`] : []),
  ]
}

// Someone with no school on their profile isn't a school athlete, so nothing
// drafted for them may mention a school, a team or being a student.
const isSchoolAthlete = (profile: Pick<Profile, 'school'>) => profile.school !== null

function athleteContext(profile: Profile, interview: Interview): string {
  const followers = totalFollowers({
    instagram: profile.instagram_followers,
    tiktok: profile.tiktok_followers,
    other: profile.other_followers,
  })
  const prefs = interview.deal_preferences as unknown as DealPreferences
  return [
    `Name: ${profile.full_name}`,
    ...(isSchoolAthlete(profile)
      ? [
          `School: ${profile.school} (${profile.division ?? 'division not stated'})`,
          `Sport: ${profile.sport ?? 'not stated'}`,
        ]
      : [
          'Not a school athlete: never say or imply they are a student-athlete or play for a school.',
          ...(profile.sport ? [`Sport or activity: ${profile.sport}`] : []),
        ]),
    `Total followers across platforms: ${followers} (${followerTier(followers)} tier)`,
    `Genuine interests: ${JSON.stringify(interview.interests)}`,
    `Brands they actually use: ${JSON.stringify(interview.brands_used)}`,
    ...whatMattersLines(interview),
    `Compensation preferences by product value tier: ` +
    `low="${COMPENSATION_ASK_LABELS[prefs.low] ?? prefs.low}", ` +
    `mid="${COMPENSATION_ASK_LABELS[prefs.mid] ?? prefs.mid}", ` +
    `high="${COMPENSATION_ASK_LABELS[prefs.high] ?? prefs.high}"` +
    (prefs.notes ? `, notes="${prefs.notes}"` : ''),
  ].join('\n')
}

async function draft(prompt: string): Promise<EmailDraft> {
  const client = createAnthropicClient()
  const response = await client.messages.create({
    model: COPILOT_MODEL,
    max_tokens: COPILOT_MAX_TOKENS,
    output_config: EMAIL_OUTPUT_CONFIG,
    messages: [{ role: 'user', content: prompt }],
  })
  const text = responseText(response, 'draftEmail')
  const parsed = emailDraftSchema.safeParse(JSON.parse(text))
  if (!parsed.success) throw new Error('Draft did not match the expected shape')
  return parsed.data
}

// Shared voice guide. These emails are the athlete selling themselves to a
// brand they genuinely like — they should read like a real, likeable person
// wrote them, not like a template.
const voice = (profile: Profile) => [
  'Voice — this is the whole point, get it right:',
  `- Sound like a real ${isSchoolAthlete(profile) ? '20-year-old' : 'person'} who is genuinely excited, not a press release.`,
  "  Warm, a little informal, human. Use contractions. Let some personality through.",
  '- Vary sentence length and rhythm. Short punchy lines are good. Avoid the',
  '  four-even-paragraphs-of-equal-length template shape.',
  '- Open with something specific from the facts below — an interest, a value, or what the brand makes —',
  isSchoolAthlete(profile)
    ? "  not \"I'm a student-athlete and I'm reaching out about a partnership.\""
    : '  not "I am reaching out about a partnership."',
  '- Show real enthusiasm for THIS brand by reacting to what the facts say about it.',
  '  Generic praise ("I love your products") reads as filler — cut it.',
  '- No corporate filler: drop "I hope this email finds you well", "I wanted to',
  '  reach out", "synergy", "leverage", "circle back", stiff closers like',
  '  "Best regards". A simple "Thanks so much," / "Talk soon," feels human.',
  '- Confident and self-respecting. State the follower count once, as a plain number, and move',
  '  on: no apology, no "small but real", no selling the audience.',
  '- Warm ≠ gushing. One genuine, grounded voice — no exclamation-point pile-ups.',
].join('\n')

// The athlete signs this email and the brand can check it. Without rules this
// explicit, every draft in a 16-draft test made something up: products they had
// "used for a year", followers who "ask what I eat", ingredients nobody listed.
const ONLY_TRUE_CLAIMS = [
  'Only true claims — this beats every other instruction here, including voice and length:',
  '- Every statement about the athlete, their followers or the brand must come from the facts',
  '  below. If you cannot point to the fact, leave the sentence out.',
  '- If there is a thread, what the athlete wrote in it is also fact: they know their own life.',
  '  Use it when it helps, add nothing to it, and never correct, take back or cast doubt on it,',
  '  even when the other facts do not mention it.',
  '- An interest or sport tells you they like it, nothing more. It does not tell you how often,',
  '  how long, how far, where or when they do it, what they wear, eat or buy, or anything that has',
  '  happened to them. Not "longtime", "a lot", "most weekends" or "my whole world".',
  '- Only say they use or know a brand if it is listed under "Brands they actually use" or they say',
  '  so in the thread, and do not add for how long, which product, or how it held up. For any other',
  '  brand, never say or imply they have used, tried, followed or noticed it before.',
  '- About followers you know the number and nothing else: not who they are, what they care about,',
  '  what they ask or buy, or whether they are real, genuine, engaged or loyal.',
  '- About the brand you know only what is written below: no ingredients, materials, history,',
  '  reputation or comparison with other brands.',
  '- Feelings about the facts, honest questions, and what they would like to try or make are',
  '  welcome. Use those for warmth instead of a made-up detail.',
  '- With few facts, write a shorter email. Short and true beats full and invented.',
  '- If the brand asks something the facts do not answer, say so plainly in a way the athlete can',
  '  stand behind, or say they will follow up with it. Never guess an answer, and never offer a',
  '  date or say when they are free unless they already have: only they know their calendar.',
  '- Before you answer, check each sentence against the facts and cut what fails.',
].join('\n')

// This athlete's own voice (from their interview), layered on top of the
// shared guide. Omitted entirely when there's no profile, which is exactly
// the pre-profile behavior.
export function athleteVoiceSection(voiceProfile: string | null): string[] {
  if (!voiceProfile) return []
  return [
    '',
    "This athlete's own voice — write like THIS person, within the rules above",
    '(if anything here conflicts with those rules, the rules win). It describes how they',
    'talk; it is not a source of facts about their life:',
    voiceProfile,
  ]
}

// "Try another version": show the drafter what the athlete didn't want, so
// the new draft takes a genuinely different angle within the same rules.
export function alternativeSection(previous: EmailDraft | undefined): string[] {
  if (!previous) return []
  return [
    '',
    'The athlete asked for a different version. Their current draft is below — write a',
    'genuinely different take (different opening, angle, and structure), with the same',
    'rules and voice. Do not reuse its sentences. It is not a source of facts: do not repeat a',
    'claim from it that the facts above do not support.',
    `--- current draft (subject: ${previous.subject}) ---`,
    previous.body,
  ]
}

export interface OutreachDraftArgs {
  profile: Profile
  interview: Interview
  brand: Brand
  fitReason: string
  previousDraft?: EmailDraft
}

export function buildOutreachPrompt(args: OutreachDraftArgs): string {
  const fitReason = displayFitReason(args.fitReason, args.brand, args.interview.category_tags)
  return [
    isSchoolAthlete(args.profile)
      ? 'Draft a first-touch NIL partnership outreach email from a student-athlete to a brand.'
      : 'Draft a first-touch partnership outreach email from an individual to a brand.',
    'The athlete will review, edit, and send it themselves from their own email account —',
    'write in their first-person voice, ready to send as-is.',
    '',
    voice(args.profile),
    ...athleteVoiceSection(args.interview.voice_profile),
    '',
    ONLY_TRUE_CLAIMS,
    '',
    'For this first email specifically:',
    '- Keep it short — 80-140 words. A tight, warm email beats a thorough one.',
    '- Lead with the genuine connection: where their interests or values meet what the brand does.',
    '- Suggest an open-ended partnership conversation; do NOT quote prices in a first email.',
    '- No placeholders, no emoji.',
    '',
    '## Athlete',
    athleteContext(args.profile, args.interview),
    '',
    '## Brand',
    `Name: ${args.brand.name}`,
    `Website: ${args.brand.domain}`,
    `Description: ${args.brand.description ?? 'n/a'}`,
    ...(fitReason ? [`Why this brand fits this athlete: ${fitReason}`] : []),
    ...alternativeSection(args.previousDraft),
  ].join('\n')
}

// First-touch outreach. The copilot only drafts — the athlete edits and sends
// it themselves via mailto.
export async function draftOutreachEmail(args: OutreachDraftArgs): Promise<EmailDraft> {
  return draft(buildOutreachPrompt(args))
}

export interface CounterDraftArgs {
  profile: Profile
  interview: Interview
  brand: Brand
  thread: Pick<Message, 'direction' | 'subject' | 'content'>[]
  // The deal is past agreement, so this is a reply about doing it.
  agreed?: boolean
  previousDraft?: EmailDraft
}

// Never a binding yes. For a school athlete, agreeing to terms can start the
// Division I NIL Go reporting clock, and some schools require approval first.
// For everyone else, saying yes is still theirs to do, not a draft's.
const negotiatingRules = (profile: Profile) => [
  'For this negotiation reply specifically:',
  "- Anchor the ask to the athlete's stated compensation preferences below and the",
  '  apparent value of the product involved. Modest following = modest, honest asks.',
  '- React like a person first — a genuine reaction to their message before the ask.',
  '- Be collaborative, not adversarial; keep the relationship warm either way.',
  '- Be concrete about what the athlete would deliver (posts they would make anyway).',
  "- If the brand's offer already meets the athlete's stated preference, say warmly that",
  '  the terms work for them; do not push for more.',
  '- Never finalize the deal in this email, even when the offer is great. Whenever the',
  ...(isSchoolAthlete(profile)
    ? [
        '  terms are settled or the brand asks for a yes, say naturally that they need to',
        '  check with their school before confirming. No "it\'s a deal", "I\'m in", or "we\'re set".',
        '- If the thread already says they are checking with their school, do not repeat it as',
        '  news; give a short, honest update that they will confirm once they hear back.',
      ]
    : [
        '  terms are settled or the brand asks for a yes, say naturally that they want to',
        '  read over the final terms before confirming. No "it\'s a deal", "I\'m in", or "we\'re set".',
      ]),
]

const agreedRules = (profile: Profile) => [
  'The athlete has already agreed to this deal. For this reply specifically:',
  '- Answer what the brand actually wrote: logistics, timing, content, or a question.',
  '- Do not reopen the terms or ask for more.',
  '- If the brand proposes new or changed terms, do not say yes to them; say naturally that',
  ...(isSchoolAthlete(profile)
    ? [
        '  they need to check those with their school first.',
        '- Earlier messages or drafts may say they still need to check with their school;',
        '  that was before they agreed, so do not repeat it.',
        '- Never claim the school approved or cleared anything unless the athlete said so in the',
        '  thread. The brand saying it does not count.',
      ]
    : ['  they want to look those over before confirming.']),
]

function counterTask({ profile, agreed }: CounterDraftArgs): string {
  if (isSchoolAthlete(profile)) {
    return agreed
      ? "Draft the student-athlete's reply to a brand about an NIL deal they already agreed on."
      : "Draft the student-athlete's reply in an ongoing NIL negotiation with a brand."
  }
  return agreed
    ? "Draft the athlete's reply to a brand about a deal they already agreed on."
    : "Draft the athlete's reply in an ongoing negotiation with a brand."
}

export function buildCounterPrompt(args: CounterDraftArgs): string {
  return [
    counterTask(args),
    'The athlete pasted in the brand\'s latest reply; write the response they would send',
    'from their own email account. First-person, ready to send.',
    '',
    voice(args.profile),
    ...athleteVoiceSection(args.interview.voice_profile),
    '',
    ONLY_TRUE_CLAIMS,
    '',
    ...(args.agreed ? agreedRules(args.profile) : negotiatingRules(args.profile)),
    '- No placeholders, no emoji.',
    '',
    '## Athlete',
    athleteContext(args.profile, args.interview),
    '',
    '## Brand',
    `Name: ${args.brand.name} (${args.brand.domain})`,
    '',
    '## Thread so far (oldest first)',
    threadAsText(args.thread),
    ...alternativeSection(args.previousDraft),
  ].join('\n')
}

// The newest messages matter most to a reply. The limit keeps a very long
// thread from making each draft expensive.
const THREAD_MAX_CHARS = 40_000

export function threadAsText(thread: CounterDraftArgs['thread']): string {
  const parts = thread.map((message) => {
    const who = message.direction === 'outbound_draft' ? 'ATHLETE' : 'BRAND'
    return `--- ${who}${message.subject ? ` (subject: ${message.subject})` : ''} ---\n${message.content}`
  })
  const kept: string[] = []
  let size = 0
  for (const part of parts.reverse()) {
    size += part.length
    if (kept.length > 0 && size > THREAD_MAX_CHARS) {
      kept.push('(earlier messages left out)')
      break
    }
    kept.push(part)
  }
  return kept.reverse().join('\n\n')
}

export function buildFollowUpPrompt(args: CounterDraftArgs): string {
  return [
    `Draft a short, friendly follow-up from ${isSchoolAthlete(args.profile) ? 'a student-athlete' : 'an individual'} to a brand that has not`,
    'replied to their outreach after about a week. They will send it themselves from',
    'their own email account. First-person, ready to send.',
    '',
    voice(args.profile),
    ...athleteVoiceSection(args.interview.voice_profile),
    '',
    ONLY_TRUE_CLAIMS,
    '',
    'For this follow-up specifically:',
    '- 50-90 words. A light nudge, not a second pitch.',
    '- No guilt-tripping, no "just circling back", no apologizing for following up.',
    '- Refer back to the earlier email naturally and add one small new reason it fits,',
    '  drawn only from what is already in the thread or the athlete facts below.',
    '- Easy out: make it clear a "not right now" is totally fine.',
    '- Subject: reuse the original subject prefixed with "Re: ".',
    '- No placeholders, no emoji.',
    '',
    '## Athlete',
    athleteContext(args.profile, args.interview),
    '',
    '## Brand',
    `Name: ${args.brand.name} (${args.brand.domain})`,
    '',
    '## What the athlete already sent (oldest first)',
    threadAsText(args.thread),
    ...alternativeSection(args.previousDraft),
  ].join('\n')
}

// Nudge after ~5 days with no reply logged; offered from the dashboard.
export async function draftFollowUpEmail(args: CounterDraftArgs): Promise<EmailDraft> {
  return draft(buildFollowUpPrompt(args))
}

// Counter/negotiation reply, grounded in the athlete's stated per-tier
// preferences. Drafted only after the athlete pastes in the brand's reply.
export async function draftCounterEmail(args: CounterDraftArgs): Promise<EmailDraft> {
  return draft(buildCounterPrompt(args))
}
