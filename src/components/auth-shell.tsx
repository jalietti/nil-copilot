import type { ReactNode } from 'react'
import Link from 'next/link'
import { LegalLinks } from '@/components/legal-page'
import { inputClass } from '@/components/ui'

// Auth fields are a touch taller than the default for easier tapping.
export const authInputClass = `${inputClass} h-12`

const PROMISES = [
  {
    title: 'You send every email',
    body: 'Drafts open in your own email app. Nothing goes out unless you click send.',
  },
  {
    title: 'We never read your inbox',
    body: 'You paste in the replies you want help with. That is all we see.',
  },
  {
    title: 'Visa guidance first',
    body: 'If you’re in the US on a visa, you get guidance up front, before you pitch anyone.',
  },
]

// Shared chrome for every public auth page. Desktop: a dark editorial panel on
// the left, the form on the right. Phones: the panel shrinks to a masthead strip
// so the form comes first.
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <header className="bg-band px-5 py-2 text-band-ink sm:px-8 lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-10">
        <Link href="/" className="flex min-h-11 items-center text-band-ink no-underline">
          <span className="display text-[22px] whitespace-nowrap lg:text-[26px]">Rookie Pitch</span>
        </Link>
        <aside className="hidden lg:block">
          <p className="serif text-[22px] text-band-muted">Made by athletes, for athletes. Open to anyone.</p>
          <p className="display mt-5 text-[clamp(72px,8vw,120px)] text-balance">
            We draft. <span className="text-band-accent">You send.</span>
          </p>
          <ul className="mt-12 border-t border-band-muted/30">
            {PROMISES.map((promise) => (
              <li key={promise.title} className="border-b border-band-muted/30 py-5">
                <p className="text-[15px] font-semibold">{promise.title}</p>
                <p className="mt-1 max-w-[44ch] text-[15px] leading-relaxed text-band-muted">
                  {promise.body}
                </p>
              </li>
            ))}
          </ul>
        </aside>
        <p className="hidden text-sm text-band-muted lg:block">Free to use. No agent, no marketplace.</p>
      </header>

      <main id="main" className="flex flex-col px-5 sm:px-8 lg:px-14">
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center gap-8 py-10 sm:py-14">
          <div className="flex flex-col gap-4">
            <h1 className="display text-[clamp(44px,11vw,64px)] text-balance">{title}</h1>
            {subtitle && <p className="body-serif text-[20px] leading-snug text-muted text-pretty">{subtitle}</p>}
          </div>
          {children}
        </div>
        <div className="mx-auto w-full max-w-[460px] border-t border-line-soft py-3 text-sm text-muted">
          <LegalLinks />
        </div>
      </main>
    </div>
  )
}
