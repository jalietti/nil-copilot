import type { Metadata } from 'next'
import { ContactEmail, LegalLead, LegalPage, LegalSection } from '@/components/legal-page'
import { LEGAL_NAME, LEGAL_OPERATOR, MINIMUM_AGE } from '@/lib/legal'

export const metadata: Metadata = { title: 'Privacy Policy · Rookie Pitch' }

// Keep this in step with what the app actually does. If a feature starts
// collecting or sharing something new, update this page and bump
// LEGAL_VERSION in src/lib/legal.ts.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" dek="What we collect, why we collect it, and how to delete it.">
      <LegalLead>
        {LEGAL_NAME} helps athletes, creators and anyone else find brands and draft partnership outreach. It’s
        run by {LEGAL_OPERATOR}, an individual in California (“we”, “us”). This policy
        explains what we collect, why, who we share it with, and how to delete it. Questions: <ContactEmail />
        .
      </LegalLead>

      <LegalSection title="The short version">
        <ul>
          <li>We never read your inbox and never send email for you. You send every email yourself.</li>
          <li>We don’t sell your data or use it for advertising.</li>
          <li>The citizenship or visa status you pick in your profile is never shared with brands or sent to the AI.</li>
          <li>You can delete your account and data any time from your Account page.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What we collect">
        <ul>
          <li>
            <strong>Account:</strong> your email address and password (stored hashed by our authentication
            provider; we can’t see it), and which version of our terms you agreed to and when. If you
            turn on two-step login, the key that links your authenticator app. Accounts from our
            invite-only pilot also have the invite code used.
          </li>
          <li>
            <strong>Profile:</strong> your name, social follower counts, citizenship or visa status (you can
            choose “prefer not to say”), and your school, sport and division if you play for a school.
          </li>
          <li>
            <strong>Interview answers:</strong> your interests, brands you use, what matters to you, deal
            preferences, and a short summary of your writing style we generate from them.
          </li>
          <li>
            <strong>Deals:</strong> the brands you pursue, drafts we write and the edits you make, brand
            replies you paste in, brand contact emails you add, and the status of each deal.
          </li>
          <li>
            <strong>Searches:</strong> what you type when you search a specific direction, and the values and
            industries you pick.
          </li>
          <li>
            <strong>Usage and technical data:</strong> which features you use, how many AI requests and
            searches you trigger, error reports, and standard server logs (like IP address and browser type)
            kept by our hosting providers. Your approximate time zone, worked out from your IP address, is used
            to show dates correctly and isn’t saved.
          </li>
        </ul>
        <p>We don’t collect payment information, and we don’t access your email account.</p>
      </LegalSection>

      <LegalSection title="How we use it">
        <ul>
          <li>
            To find brands that fit your interests and to draft outreach, counters, and follow-ups in your
            voice.
          </li>
          <li>
            To show you guidance for your citizenship or visa situation. We don’t use it to decide what you
            can access.
          </li>
          <li>To keep the service running and secure, enforce usage limits, and fix problems.</li>
          <li>To tell people from bots when someone signs up or logs in.</li>
          <li>
            To understand how the app is used, using page counts, event counts and internal IDs rather than
            your answers or drafts.
          </li>
          <li>
            To learn which brands tend to respond. We may record brand-level facts (for example, that a brand
            replied to someone, or which contact address worked) without recording who you are or what was
            written.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Who we share it with">
        <p>
          Nothing reaches a brand unless you send it from your own email. We share data only with service
          providers that run parts of the app for us:
        </p>
        <ul>
          <li>
            <strong>Supabase:</strong> database and sign-in. Stores everything listed above.
          </li>
          <li>
            <strong>Vercel:</strong> hosts the website and counts page visits.
          </li>
          <li>
            <strong>Cloudflare:</strong> runs the bot check on our sign-up and log-in pages. It receives your
            IP address and technical details about your browser.
          </li>
          <li>
            <strong>Have I Been Pwned:</strong> checks new passwords against known leaks. It receives five
            characters of a scrambled version of the password, never the password or who you are.
          </li>
          <li>
            <strong>Resend:</strong> receives your email address to deliver account emails,
            like confirmations and password resets.
          </li>
          <li>
            <strong>Anthropic:</strong> the AI that writes drafts and reads your interview. It receives your
            profile (without the citizenship or visa status you picked), interview answers, and the deal thread
            needed for each draft. It reads anything you type or paste there, so leave out details you don’t want
            it to see. Its terms bar it from training its models on this, and it normally deletes it within 30
            days.
          </li>
          <li>
            <strong>Tavily:</strong> web search for brand discovery. It receives search terms built from your
            interests, brand names, and anything you type into a specific search. We don’t add your name or
            contact details. It may keep searches to improve its service, so leave private details out of them.
          </li>
          <li>
            <strong>Inngest:</strong> runs brand searches in the background. It receives internal IDs, your
            interests, values and industries, what you searched for, and the brands found.
          </li>
          <li>
            <strong>Sentry:</strong> error reports, so we can fix bugs.
          </li>
          <li>
            <strong>PostHog:</strong> product analytics, using internal IDs and counts, never your form
            contents.
          </li>
        </ul>
        <p>
          We may also disclose information if the law requires it, or to protect the safety of our users or
          the service.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and tracking">
        <p>
          The only cookies we set keep you logged in. They’re required for the app to work, so there’s nothing
          to opt out of. Your browser also remembers which drafts you’ve opened in your email, using draft IDs
          and never the text. Cloudflare’s bot check may store what it needs to do its job. We don’t use
          advertising or cross-site tracking cookies, and we don’t let other companies follow you from our site
          to others. We count
          page visits with Vercel Web Analytics, which sets no cookies and doesn’t follow you to other sites;
          we remove deal IDs and search terms from page addresses before they’re counted. Because we don’t track you across other sites, our
          behavior is the same whether or not your browser sends a “Do Not Track” signal.
        </p>
      </LegalSection>

      <LegalSection title="Keeping and deleting your data">
        <p>
          We keep your data while your account is open. Deleting your account (Account page → Delete account)
          permanently removes your profile, interview, deals, and messages. Usage counts and brand-level facts
          stay in our totals but are no longer linked to you. Our analytics keeps past events under a random ID
          that no longer leads to an account. Copies in our providers’ logs and backups expire on their normal
          schedule.
        </p>
      </LegalSection>

      <LegalSection title="Your choices and rights">
        <p>
          You can view and edit your profile and interview in the app at any time. To get a copy of your data,
          correct something, or delete it, email <ContactEmail />. Depending on where you live, you may have
          additional privacy rights; we’ll honor these requests wherever you are. We don’t sell or share your
          personal information for advertising, and we won’t treat you differently for using your rights.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Each person’s data is isolated at the database level, and keys to outside services stay on our
          servers. No system is perfectly secure, so we can’t guarantee absolute security. If we learn of a
          breach affecting you, we’ll tell you.
        </p>
      </LegalSection>

      <LegalSection title="Age and location">
        <p>
          {LEGAL_NAME} is for people {MINIMUM_AGE} and older. We don’t knowingly collect data from anyone
          younger, and we’ll delete an account if we learn its owner is under {MINIMUM_AGE}. {LEGAL_NAME} is
          built for people in the United States, and that’s where our providers store data.
        </p>
      </LegalSection>

      <LegalSection title="If you represent a brand">
        <p>
          We keep public business details about brands: name, website, logo, a short description, and a contact
          email published on the brand’s own site. To have your brand corrected or removed, email{' '}
          <ContactEmail />.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          If we make a material change to this policy, we’ll update the date above and ask you to agree again
          before you keep using the app.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
