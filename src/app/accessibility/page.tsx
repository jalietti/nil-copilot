import type { Metadata } from 'next'
import { ContactEmail, LegalLead, LegalPage, LegalSection } from '@/components/legal-page'
import { LEGAL_NAME } from '@/lib/legal'

export const metadata: Metadata = { title: 'Accessibility · Rookie Pitch' }

export default function AccessibilityPage() {
  return (
    <LegalPage title="Accessibility" dek="Everyone should be able to use this. Tell us where you can’t.">
      <LegalLead>
        We want {LEGAL_NAME} to work for people who use a keyboard, a screen reader, larger text, or any
        other assistive technology.
      </LegalLead>

      <LegalSection title="What we aim for">
        <p>
          Our target is the Web Content Accessibility Guidelines (WCAG) 2.2, level AA. We haven’t had an
          outside audit, so we don’t claim to meet every part of it.
        </p>
      </LegalSection>

      <LegalSection title="What we do">
        <ul>
          <li>Run automated accessibility checks on our main pages whenever the app changes.</li>
          <li>Build forms and menus so they work from the keyboard, with labels a screen reader can use.</li>
          <li>Never rely on color alone, and follow your device’s light or dark setting.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Known limits">
        <p>
          Sign-up and log-in use a bot check from Cloudflare that we don’t control. If it blocks you, email us
          and we’ll help you get in.
        </p>
      </LegalSection>

      <LegalSection title="Tell us about a problem">
        <p>
          Email <ContactEmail /> with the page and what went wrong. If something
          in the app is stopping you, we’ll help you another way while we fix it.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
