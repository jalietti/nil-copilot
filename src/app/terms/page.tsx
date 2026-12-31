import type { Metadata } from 'next'
import Link from 'next/link'
import { ContactEmail, LegalLead, LegalPage, LegalSection } from '@/components/legal-page'
import { LEGAL_NAME, LEGAL_OPERATOR, MINIMUM_AGE } from '@/lib/legal'

export const metadata: Metadata = { title: 'Terms of Service · Rookie Pitch' }

// Bump LEGAL_VERSION in src/lib/legal.ts when these change materially.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" dek="The ground rules for using Rookie Pitch.">
      <LegalLead>
        {LEGAL_NAME} is run by {LEGAL_OPERATOR}, an individual in California (“we”, “us”). These terms are an
        agreement between you and us. By creating an account or
        using {LEGAL_NAME}, you agree to them and to our{' '}
        <Link href="/privacy" className="font-semibold text-accent-text underline underline-offset-4">
          Privacy Policy
        </Link>
        . If you don’t agree, don’t use the service.
      </LegalLead>

      <LegalSection title="Who can use it">
        <p>
          You must be at least {MINIMUM_AGE} and able to agree to these terms. You don’t have to be an athlete.{' '}
          {LEGAL_NAME} is built for people in the United States. One account per person; keep your login to
          yourself, and you’re responsible for activity on your account.
        </p>
      </LegalSection>

      <LegalSection title="What Rookie Pitch is, and isn’t">
        <p>
          {LEGAL_NAME} (called NIL Copilot until December 2026) is a copilot. It suggests brands and drafts
          emails; <strong>you</strong> decide what to send and send it yourself from your own email. We never
          contact brands for you.
        </p>
        <ul>
          <li>
            We are not your agent, manager, or representative, and we aren’t a licensed athlete agent or talent
            agency. We don’t contact brands, negotiate, or sign anything on your behalf, and we don’t take a share
            of any deal.
          </li>
          <li>
            We are not a law firm and don’t give legal, tax, financial, or immigration advice. Guidance in the
            app, including citizenship and visa guidance, is general information. Talk to a
            qualified professional before you act on it and, if you’re a student, to your school’s compliance
            office or international student office (DSO).
          </li>
          <li>
            We aren’t affiliated with or endorsed by the NCAA, any conference, any school, or any brand shown
            in the app.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Your responsibilities">
        <ul>
          <li>
            If you play for a school, follow the NIL rules that apply to you, including NCAA, conference,
            school, and state rules, and any disclosure or reporting your school requires.
          </li>
          <li>
            Make it clear in your posts when a brand paid you or gave you product, as the Federal Trade
            Commission (FTC) requires.
          </li>
          <li>Give true information about yourself, including your follower counts.</li>
          <li>
            If you’re on a visa, make sure any paid or gifted brand work is allowed for your status before you agree to
            anything.
          </li>
          <li>
            Read every draft before you send it. Drafts are written by AI and can state things that aren’t
            true, so don’t rely on any fact in one without checking it. You’re responsible for what you send and
            agree to.
          </li>
          <li>Follow the law when you email brands, including anti-spam laws.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>Don’t use {LEGAL_NAME} to:</p>
        <ul>
          <li>send spam, mass email, or anything deceptive, or impersonate anyone;</li>
          <li>break the law or anyone else’s rights;</li>
          <li>scrape, overload, reverse engineer, or get around usage limits or security; or</li>
          <li>create accounts automatically, open extra accounts, or share or resell access.</li>
        </ul>
        <p>To keep costs fair, we set daily limits on drafts and brand searches, and may change them.</p>
      </LegalSection>

      <LegalSection title="Brand information">
        <p>
          Brand suggestions and contact details come from public web sources and AI analysis. They may be out
          of date or wrong. We don’t guarantee that any brand will reply, offer a deal, or pay you. Check who you’re dealing with
          before you share personal details, sign, or ship anything. If you represent a brand and want its
          listing corrected or removed, email <ContactEmail />.
        </p>
      </LegalSection>

      <LegalSection title="Your content">
        <p>
          You own what you put into {LEGAL_NAME} and the drafts made for you. You give us permission to store
          and process it only as needed to run the service, as described in our Privacy Policy.
        </p>
        <p>
          If you think something in {LEGAL_NAME} uses your copyrighted work or trademark without permission,
          email <ContactEmail /> with what it is and where you saw it. We’ll review it and remove it if it
          shouldn’t be there.
        </p>
      </LegalSection>

      <LegalSection title="The service">
        <p>
          {LEGAL_NAME} is free right now. If that changes, we’ll tell you first and never charge you without your
          say-so. It’s early software: features may change, break, or be
          discontinued, and we may suspend or close accounts that break these terms. You can stop using it and
          delete your account any time.
        </p>
      </LegalSection>

      <LegalSection title="Disclaimers and limits on liability">
        <p>
          {LEGAL_NAME} is provided “as is” and “as available,” without warranties of any kind, to the fullest
          extent the law allows. We aren’t liable for indirect or consequential damages, or for deals,
          payments, or eligibility outcomes, that result from your use of the service. Our total liability for
          any claim is limited to $50. Some places don’t allow these limits, so they may not fully apply to
          you, and nothing here limits liability that the law says can’t be limited.
        </p>
        <p>
          If your misuse of the service, or breaking these terms, leads to a claim against us, you agree to
          cover the reasonable costs of that claim.
        </p>
      </LegalSection>

      <LegalSection title="General">
        <p>
          If something goes wrong between us, email <ContactEmail /> first and give us 30 days to sort it out.
          These terms are governed by the laws of the State of California, and any lawsuit has to be filed in
          the state or federal courts there, unless the law where you live says otherwise.
        </p>
        <p>
          These terms and the Privacy Policy are the whole agreement between us. If a court finds that one part
          can’t be enforced, the rest still applies. If we don’t enforce something right away, we can still
          enforce it later. If we make a material change, we’ll update the date above and ask you to agree
          again.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
