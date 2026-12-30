'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ChevronDownIcon, HomeIcon, TargetIcon } from './icons'
import { SignOutButton } from './sign-out-button'
import { Logo } from './ui'

// Two destinations only (Hick's law): Home holds the whole pipeline, Brands
// finds new ones. Account lives behind the avatar. Desktop gets a quiet
// masthead sidebar; phones get a top bar plus a bottom tab bar in thumb reach.

const NAV = [
  { href: '/dashboard', label: 'Home', Icon: HomeIcon, match: ['/dashboard', '/deals'] },
  { href: '/brands', label: 'Brands', Icon: TargetIcon, match: ['/brands'] },
]

const menuItem =
  'flex h-11 w-full items-center rounded-md px-3 text-[15px] font-medium text-muted hover:bg-surface-2 hover:text-ink'

function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || '?'
  )
}

export function AppSidebar({ name, matchesToReview }: { name: string; matchesToReview: number }) {
  const pathname = usePathname()
  const initials = initialsOf(name)
  const items = NAV.map((item) => ({
    ...item,
    active: item.match.some((m) => pathname.startsWith(m)),
    count: item.href === '/brands' ? matchesToReview : 0,
  }))

  return (
    <>
      {/* Phones: masthead bar. */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line-soft/70 bg-bg/85 pr-[max(env(safe-area-inset-right),20px)] pl-[max(env(safe-area-inset-left),20px)] backdrop-blur-xl backdrop-saturate-150 md:hidden">
        <Logo href="/dashboard" />
        <AccountMenu name={name} initials={initials} placement="below" />
      </header>

      {/* Desktop: sidebar. */}
      <nav
        aria-label="Main"
        className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col gap-10 border-r border-line-soft px-7 py-8 md:flex"
      >
        <Logo href="/dashboard" />
        <div className="flex flex-col">
          {items.map(({ href, label, active, count }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex h-11 items-center justify-between text-[15px] transition-colors ${
                active ? 'font-semibold text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${active ? 'bg-accent' : 'bg-transparent'}`}
                />
                {label}
              </span>
              {count > 0 && (
                <>
                  <span aria-hidden="true" className="text-[13px] font-normal text-subtle tabular-nums">
                    {count}
                  </span>
                  <span className="sr-only">, {count} matches to review</span>
                </>
              )}
            </Link>
          ))}
        </div>
        <div className="mt-auto">
          <AccountMenu name={name} initials={initials} placement="above" />
        </div>
      </nav>

      {/* Phones: bottom tab bar, frosted, above the home indicator. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[var(--tabbar-h)] justify-center gap-16 border-t border-line-soft/70 bg-bg/85 pt-2 pr-[env(safe-area-inset-right)] pb-[max(env(safe-area-inset-bottom),12px)] pl-[env(safe-area-inset-left)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
      >
        {items.map(({ href, label, Icon, active, count }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`relative flex min-h-11 min-w-[72px] flex-col items-center gap-1 pt-1 text-[11px] ${
              active ? 'font-semibold text-ink' : 'font-medium text-subtle'
            }`}
          >
            <Icon size={24} strokeWidth={1.9} />
            {label}
            {count > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 ml-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink tabular-nums"
                >
                  {count}
                </span>
                <span className="sr-only">, {count} matches to review</span>
              </>
            )}
          </Link>
        ))}
      </nav>
    </>
  )
}

function AccountMenu({
  name,
  initials,
  placement,
}: {
  name: string
  initials: string
  placement: 'above' | 'below'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  // A disclosure (button + list of links), not an ARIA menu: Tab moves through
  // the items, Escape closes and hands focus back to the trigger.
  useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const below = placement === 'below'

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-2.5 text-[14px] text-ink"
      >
        <span className="sr-only">Account menu{below && name ? ` for ${name}` : ''}</span>
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-ink text-xs font-semibold text-bg"
        >
          {initials}
        </span>
        {!below && (
          <>
            <span className="truncate">{name || 'Account'}</span>
            <ChevronDownIcon size={16} className="text-subtle" />
          </>
        )}
      </button>
      {open && (
        <div
          className={`absolute z-40 w-56 rounded-md border border-line-soft bg-surface p-1.5 shadow-sheet ${
            below ? 'top-full right-0 mt-1' : 'bottom-full left-0 mb-1'
          }`}
        >
          <Link href="/account" onClick={() => setOpen(false)} className={menuItem}>
            Profile &amp; account
          </Link>
          <SignOutButton className={menuItem} />
        </div>
      )}
    </div>
  )
}
