import Link from 'next/link'
import { BrandMark, Logo, buttonClass, sheetClass } from '@/components/ui'
import { LegalLinks } from '@/components/legal-page'
import { ArrowRightIcon } from '@/components/icons'
import { SAMPLE_REPORT } from '@/lib/sample-report'

const SHELL = 'mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-14'

const PLAYS = [
  {
    n: '01',
    title: 'Tell it who you are',
    body: 'A short interview: what you’re into, the brands you already use, your sport if you play one, and what a deal is worth to you.',
  },
  {
    n: '02',
    title: 'Read your scouting reports',
    body: 'It researches the live web for brands that fit you, reads their pages, and tells you why each one fits and who to email.',
  },
  {
    n: '03',
    title: 'Send it yourself',
    body: 'It drafts the pitch and the counter in your voice. You edit it, open it in your own email app, and hit send.',
  },
]

const PROMISES = [
  {
    title: 'From your own inbox',
    body: 'Every email opens in your email app. Nothing goes out unless you click send.',
  },
  {
    title: 'We never read your inbox',
    body: 'You paste in the replies you want help with. That’s all it sees.',
  },
  {
    title: 'Visa guidance first',
    body: 'If you’re in the US on a visa, you get guidance before the first pitch, and a reminder to check before agreeing.',
  },
]

const FIT_ROWS = [
  { label: 'Ocean conservation', value: 'Fits', fits: true },
  { label: 'Small independent brands', value: 'Fits', fits: true },
  { label: 'Contact', value: 'press@glassreef.test', fits: false },
]

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className={`${SHELL} flex items-center justify-between gap-2 py-3 sm:gap-4 sm:py-5`}>
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2 min-[375px]:gap-3 sm:gap-6">
          <Link href="/login" className={buttonClass({ variant: 'text' })}>
            Log in
          </Link>
          <Link href="/signup" className={buttonClass({ variant: 'primary' })}>
            Get started
          </Link>
        </nav>
      </header>

      <main id="main">
        <section
          className={`${SHELL} flex flex-wrap items-end gap-12 pt-10 pb-20 sm:pt-14 lg:gap-16 lg:pb-28`}
        >
          <div className="min-w-0 flex-[999_1_340px] lg:basis-[560px]">
            <p className="serif mb-5 text-[19px] text-muted sm:mb-7 sm:text-[22px]">
              Made by athletes, for athletes. Open to anyone.
            </p>
            <h1 className="display text-[clamp(60px,13vw,148px)] text-balance">
              Brand deals that fit who you are.
            </h1>
            <p className="mt-8 max-w-[34ch] text-[18px] leading-relaxed text-pretty text-muted sm:mt-10 sm:text-[20px]">
              Your copilot scouts brands you actually care about and drafts the pitch. You make the
              call, and you send every email yourself.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4 sm:mt-10">
              <Link href="/signup" className={buttonClass({ variant: 'primary', size: 'lg' })}>
                Start your scouting report
                <ArrowRightIcon size={18} />
              </Link>
              <Link href="/sample-report" className={buttonClass({ variant: 'text' })}>
                See a sample report
              </Link>
              <span className="basis-full text-sm text-subtle">
                Free · any follower count · setup takes about five minutes
              </span>
            </div>
          </div>

          <figure className="m-0 min-w-0 flex-[1_1_340px]">
            <div role="img" aria-label="Sample scouting report for Glass Reef, a fictional dive gear brand" className={`${sheetClass} overflow-hidden`}>
              <div className="bg-band px-5 pt-5 pb-6 text-band-ink sm:px-6">
                <div className="flex items-baseline justify-between text-xs text-band-muted">
                  <span className="serif text-[17px] text-band-ink">Scouting report</span>
                  <span className="tabular-nums">No. 014</span>
                </div>
                <div className="mt-4 flex items-center gap-4">
                  <BrandMark name="Glass Reef" size="lg" />
                  <div className="min-w-0">
                    <div className="display text-[40px] text-band-ink sm:text-[44px]">
                      Glass Reef
                    </div>
                    <div className="mt-1 text-[13px] text-band-muted">
                      Dive gear · Ocean · Independent
                    </div>
                  </div>
                </div>
              </div>
              <div className="px-5 pt-6 pb-6 sm:px-6">
                <div className="eyebrow">The read</div>
                <p className="body-serif mt-1.5 text-[20px] leading-[1.4] text-pretty sm:text-[22px]">
                  {SAMPLE_REPORT.read}
                </p>
                <ul className="mt-5 border-t border-line-soft text-sm">
                  {FIT_ROWS.map((row) => (
                    <li
                      key={row.label}
                      className="flex justify-between gap-3 border-b border-line-soft py-3 last:border-b-0"
                    >
                      <span>{row.label}</span>
                      <span
                        className={
                          row.fits ? 'font-semibold text-agreed' : 'min-w-0 truncate tabular-nums'
                        }
                      >
                        {row.value}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <figcaption className="mt-3 text-xs text-subtle">
              Illustration. Glass Reef is a fictional brand.
            </figcaption>
          </figure>
        </section>

        <section aria-labelledby="plays" className="border-t border-line">
          <div className={`${SHELL} flex flex-wrap gap-10 pt-16 pb-20 lg:gap-16 lg:pt-24 lg:pb-28`}>
            <div className="flex-[1_1_320px]">
              <h2 id="plays" className="display text-[clamp(56px,10vw,88px)]">
                Three plays.
              </h2>
              <p className="serif mt-5 max-w-[18ch] text-[22px] text-muted sm:text-[24px]">
                No agent, no marketplace, no generic protein powder.
              </p>
            </div>
            <ol role="list" className="m-0 min-w-0 flex-[999_1_340px] list-none p-0 lg:basis-[560px]">
              {PLAYS.map((play, i) => (
                <li
                  key={play.n}
                  className={`flex gap-5 border-t py-8 sm:gap-10 sm:py-9 ${
                    i === 0 ? 'border-ink' : 'border-line'
                  } ${i === PLAYS.length - 1 ? 'border-b' : ''}`}
                >
                  <span
                    aria-hidden="true"
                    className="display numeral-outline w-[72px] flex-none text-[64px] tabular-nums sm:w-[120px] sm:text-[96px]"
                  >
                    {play.n}
                  </span>
                  <div className="min-w-0">
                    <h3 className="mt-1 mb-2 text-[21px] font-semibold sm:text-2xl">
                      {play.title}
                    </h3>
                    <p className="max-w-[46ch] leading-relaxed text-muted">{play.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="promise" className="bg-band text-band-ink">
          <div className={`${SHELL} pt-20 pb-20 lg:pt-28 lg:pb-30`}>
            <h2 id="promise" className="display text-[clamp(64px,15vw,132px)] text-band-ink">
              We draft.
              <br />
              You send.
              <br />
              <span className="text-band-accent">Always.</span>
            </h2>
            <div className="mt-12 grid border-t border-band-muted/30 sm:grid-cols-3 lg:mt-18">
              {PROMISES.map((item, i) => (
                <div
                  key={item.title}
                  className={`border-band-muted/30 py-7 sm:pt-7 sm:pb-0 ${
                    i > 0 ? 'border-t sm:border-t-0 sm:border-l sm:pl-8' : ''
                  } ${i < PROMISES.length - 1 ? 'sm:pr-8' : ''}`}
                >
                  <h3 className="mb-2 text-lg font-semibold text-band-ink">{item.title}</h3>
                  <p className="max-w-[34ch] leading-relaxed text-band-muted">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className={`${SHELL} flex flex-wrap items-end justify-between gap-10 pt-20 pb-16 lg:pt-32 lg:pb-24`}
        >
          <h2 className="display max-w-[11ch] text-[clamp(52px,10vw,104px)]">
            Your next deal starts with one email.
          </h2>
          <Link href="/signup" className={buttonClass({ variant: 'primary', size: 'lg' })}>
            Get started
            <ArrowRightIcon size={18} />
          </Link>
        </section>
      </main>

      <footer className="border-t border-line">
        <div
          className={`${SHELL} flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-7 pb-10 text-[13px] text-subtle`}
        >
          <span className="serif text-base">Made by a Bronco.</span>
          <span>Rookie Pitch gives general information, not legal or tax advice.</span>
          <LegalLinks />
        </div>
      </footer>
    </div>
  )
}
