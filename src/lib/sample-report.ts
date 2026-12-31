import { interestFit } from './interest-fit'

// The sample report anyone can read without an account. The person and the
// brand are invented, and .test addresses can never belong to anyone, so it
// costs no search and can't be mistaken for a list of real brands. The draft
// follows the same rules as real ones (see ONLY_TRUE_CLAIMS in
// draft-email.ts): every line comes from Sam's answers or the report.

const looksFor = ['Ocean conservation', 'Small independent brands', 'Specialty coffee']

const brand = {
  name: 'Glass Reef',
  domain: 'glassreef.test',
  description: 'Reusable dive and snorkel gear from a two-person workshop. Part of every sale goes to reef cleanups.',
  categories: ['dive-gear', 'ocean-conservation', 'independent-brands'],
  contactEmail: 'press@glassreef.test',
  sources: ['glassreef.test', 'glassreef.test/contact'],
}

export const SAMPLE_REPORT = {
  person: {
    name: 'Sam Rivera',
    answers: [
      { question: 'What are you genuinely into?', answer: 'Open water swimming, beach cleanups, specialty coffee' },
      { question: 'What matters to you in a partnership?', answer: 'Small brands that actually do something for the ocean' },
      { question: 'How many followers do you have?', answer: '1,840 across Instagram and TikTok' },
      { question: 'What would make a deal worth it?', answer: 'Free product is enough for everyday gear' },
    ],
  },
  brand,
  read: 'Reusable ocean gear from a brand that puts part of every sale into reef cleanups. It’s the conservation work you care about, from the kind of small brand you asked for.',
  fits: interestFit(looksFor, brand, [
    { want: looksFor[0], verdict: 'fits', proof: 'part of every sale goes to reef cleanups' },
    { want: looksFor[1], verdict: 'fits', proof: 'made by the two of us in our workshop' },
    { want: looksFor[2], verdict: 'not_mentioned', proof: null },
  ]),
  draft: {
    subject: 'Open water swimmer who likes what you do for reefs',
    body: `Hi Glass Reef team,

Reusable snorkel gear, and part of every sale goes to reef cleanups? That’s exactly the kind of brand I was hoping to find.

I’m Sam. I swim open water, I’m into beach cleanups, and I want to work with small brands that actually do something for the ocean. You’re clearly one of them.

I’d love to try your gear in the water and share what I honestly think of it. I have 1,840 followers across Instagram and TikTok.

Would you be open to talking about a partnership? I’d like to hear what would be useful to you.

Thanks so much,
Sam`,
  },
}
