import Link from 'next/link'
import { Logo, buttonClass } from '@/components/ui'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1080px] flex-col px-5 py-3 sm:px-8 sm:py-5">
      <Logo />
      <main id="main" className="flex flex-1 flex-col items-start justify-center gap-6 pb-24">
        <h1 className="display text-[clamp(52px,10vw,96px)]">Page not found.</h1>
        <p className="body-serif text-[20px] text-muted">The link may be old, or the page may have moved.</p>
        <Link href="/" className={buttonClass({ variant: 'primary', size: 'lg' })}>
          Go to the home page
        </Link>
      </main>
    </div>
  )
}
