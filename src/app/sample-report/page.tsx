import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRightIcon } from '@/components/icons'
import { LegalLinks } from '@/components/legal-page'
import { FitList, ReportSection } from '@/components/report-parts'
import { BrandMark, Logo, buttonClass, sheetClass } from '@/components/ui'
import { SAMPLE_REPORT } from '@/lib/sample-report'

export const metadata: Metadata = {
  title: 'Sample scouting report · Rookie Pitch',
  description: 'An example of a Rookie Pitch report: why a brand fits you, who to email, and a pitch to edit and send. No account needed.',
}

const SHELL = 'mx-auto max-w-[1080px] px-5 sm:px-8'
const STEP_HEADING = 'serif text-[26px] leading-tight md:text-[30px]'

const { person, brand, read, fits, draft } = SAMPLE_REPORT
const firstName = person.name.split(' ')[0]

export default function SampleReportPage() {
  return (
    <div className="min-h-screen">
      <header className={`${SHELL} flex items-center justify-between gap-4 py-3 sm:py-5`}>
        <Logo />
        <Link href="/signup" className={buttonClass({ variant: 'secondary' })}>
          Get started
        </Link>
      </header>

      <main id="main" className={`${SHELL} pt-8 pb-20 sm:pt-14 lg:pb-28`}>
        <h1 className="display max-w-[12ch] text-[clamp(52px,10vw,96px)] text-balance">
          A sample scouting report.
        </h1>
        <p className="body-serif mt-5 max-w-[46ch] text-[19px] leading-snug text-pretty text-muted sm:text-[22px]">
          An example we wrote to show you what a report looks like. {firstName} and {brand.name} are
          made up. Yours come from live research on real brands.
        </p>

        <section aria-labelledby="answers" className="mt-12 border-t border-ink pt-5 lg:mt-16">
          <h2 id="answers" className={STEP_HEADING}>
            What {firstName} told it
          </h2>
          <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {person.answers.map(({ question, answer }) => (
              <div key={question}>
                <dt className="text-[13px] text-subtle">{question}</dt>
                <dd className="mt-1 text-[16px] leading-relaxed text-ink">{answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="report" className="mt-14 border-t border-ink pt-5 lg:mt-18">
          <h2 id="report" className={STEP_HEADING}>
            What it found
          </h2>
          <div className={`mt-6 overflow-hidden ${sheetClass}`}>
            <div className="flex flex-col gap-4 bg-band px-5 py-7 text-band-ink sm:flex-row sm:items-center sm:gap-5 sm:px-9 sm:py-9">
              <BrandMark name={brand.name} size="xl" />
              <div className="min-w-0">
                <p className="display text-[56px] break-words text-white xl:text-[72px]">{brand.name}</p>
                <p className="mt-2 text-[13px] text-band-muted sm:text-sm">
                  {brand.domain} · Dive gear · Ocean conservation
                </p>
              </div>
            </div>
            <div className="px-5 pt-7 pb-9 sm:px-9">
              <p className="text-xs text-subtle xl:text-[13px]">The read</p>
              <p className="body-serif mt-2 max-w-[38ch] text-[22px] leading-[1.4] text-pretty text-ink xl:text-[25px]">
                {read}
              </p>
              <div className="mt-8 grid gap-x-10 gap-y-7 xl:grid-cols-2">
                <ReportSection title={`Fit with ${firstName}’s interests`} rule="ink">
                  <FitList fits={fits} />
                </ReportSection>
                <ReportSection title="What they make" rule="ink-lg">
                  <p className="mt-2.5 text-[15px] leading-relaxed text-muted">{brand.description}</p>
                </ReportSection>
                <ReportSection title="Who to email">
                  <p className="mt-2.5 text-[17px] break-all text-ink">{brand.contactEmail}</p>
                  <p className="mt-1 text-[13px] text-subtle">Found on their website</p>
                </ReportSection>
                <ReportSection title={`Scouted from ${brand.sources.length} pages`}>
                  <ul className="m-0 mt-2.5 flex list-none flex-col gap-1.5 p-0 text-[14px] text-muted">
                    {brand.sources.map((source) => (
                      <li key={source}>{source}</li>
                    ))}
                  </ul>
                </ReportSection>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="pitch" className="mt-14 border-t border-ink pt-5 lg:mt-18">
          <h2 id="pitch" className={STEP_HEADING}>
            The pitch it drafts
          </h2>
          <p className="mt-2 max-w-[60ch] leading-relaxed text-pretty text-muted">
            {firstName} edits it, opens it in their own email app, and presses send. We never send it.
          </p>
          <div className={`mt-6 px-5 py-6 sm:px-9 sm:py-8 ${sheetClass}`}>
            <dl className="text-[15px]">
              <div className="grid grid-cols-[62px_1fr] border-b border-line-soft py-3">
                <dt className="text-[13px] text-subtle">To</dt>
                <dd className="min-w-0 break-all text-ink">{brand.contactEmail}</dd>
              </div>
              <div className="grid grid-cols-[62px_1fr] border-b border-line-soft py-3">
                <dt className="text-[13px] text-subtle">Subject</dt>
                <dd className="min-w-0 text-ink">{draft.subject}</dd>
              </div>
            </dl>
            <p className="mt-5 max-w-[65ch] text-base leading-[1.65] whitespace-pre-line text-ink">
              {draft.body}
            </p>
          </div>
        </section>

        <section aria-labelledby="yours" className="mt-20 flex flex-wrap items-end justify-between gap-8 lg:mt-28">
          <h2 id="yours" className="display max-w-[11ch] text-[clamp(48px,9vw,88px)]">
            Now get yours.
          </h2>
          <div className="flex flex-col gap-3">
            <Link href="/signup" className={buttonClass({ variant: 'primary', size: 'lg' })}>
              Start your scouting report
              <ArrowRightIcon size={18} />
            </Link>
            <span className="text-sm text-subtle">Free · setup takes about five minutes</span>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${SHELL} flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-7 pb-10 text-[13px] text-subtle`}>
          <Link href="/" className="inline-flex min-h-11 items-center hover:text-ink">
            Rookie Pitch
          </Link>
          <LegalLinks />
        </div>
      </footer>
    </div>
  )
}
