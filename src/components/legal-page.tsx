import type { ReactNode } from 'react'
import Link from 'next/link'
import { Logo } from '@/components/ui'
import { LEGAL_CONTACT_EMAIL, LEGAL_UPDATED_LABEL } from '@/lib/legal'

// Shared chrome for the public policy pages: readable
// single-column text, reachable signed in or out.
export function LegalPage({ title, dek, children }: { title: string; dek?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="mx-auto max-w-[1080px] px-5 py-3 sm:px-8 sm:py-5">
        <Logo />
      </header>
      <main id="main" className="mx-auto max-w-[1080px] px-5 pt-8 pb-20 sm:px-8 sm:pt-14">
        <div className="max-w-[65ch] border-t-2 border-ink pt-6">
          <h1 className="display text-[clamp(52px,10vw,96px)] text-balance">{title}</h1>
          {dek && (
            <p className="body-serif mt-5 text-[20px] leading-snug text-muted text-pretty sm:text-[23px]">{dek}</p>
          )}
          <p className="eyebrow mt-5">Last updated {LEGAL_UPDATED_LABEL}</p>
        </div>
        <div className="mt-10 flex max-w-[65ch] flex-col gap-10">{children}</div>
      </main>
      <LegalFooter />
    </div>
  )
}

// Intro paragraph under the title, slightly larger than section text.
export function LegalLead({ children }: { children: ReactNode }) {
  return <p className="text-[17px] leading-[1.7] text-ink text-pretty">{children}</p>
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-5 text-[16px] leading-[1.7] text-ink text-pretty [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2.5">
      <h2 className="display text-[28px] leading-none">{title}</h2>
      {children}
    </section>
  )
}

export function ContactEmail() {
  return (
    <a
      href={`mailto:${LEGAL_CONTACT_EMAIL}`}
      className="font-semibold text-accent-text underline underline-offset-4"
    >
      {LEGAL_CONTACT_EMAIL}
    </a>
  )
}

export function LegalLinks() {
  return (
    <nav aria-label="Legal" className="flex gap-4">
      <Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-ink">
        Privacy
      </Link>
      <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-ink">
        Terms
      </Link>
      <Link href="/accessibility" className="inline-flex min-h-11 items-center hover:text-ink">
        Accessibility
      </Link>
    </nav>
  )
}

function LegalFooter() {
  return (
    <footer className="border-t border-line-soft">
      <div className="mx-auto flex max-w-[1080px] flex-wrap justify-between gap-3 px-5 py-6 text-sm text-muted sm:px-8">
        <Link href="/" className="inline-flex min-h-11 items-center hover:text-ink">
          Rookie Pitch
        </Link>
        <LegalLinks />
      </div>
    </footer>
  )
}
