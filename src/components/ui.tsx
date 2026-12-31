import Link from 'next/link'
import { Children, cloneElement, isValidElement, useId, type ComponentProps, type ReactNode } from 'react'
import { brandInitials, brandMarkColor } from '@/lib/brand-mark'
import { brandLogoUrl } from '@/lib/brand-logo-url'
import { dealStage, type StageTone } from '@/lib/deal-stage'
import { LOGO_MARK } from '@/lib/logo-mark'
import type { DealStatus } from '@/lib/supabase/types'
import { BrandLogoImage } from './brand-logo-image'
import { AlertIcon, InfoIcon } from './icons'

// Shared building blocks. Rules they encode:
// - Bronco Red (`primary`, `outline`) means "act here". One primary per view.
// - Every interactive target is at least 44px tall.
// - Errors are Terracotta + an icon, never red, so they can't read as a button.

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'text'
type ButtonSize = 'sm' | 'md' | 'lg'

// Press feedback (a 1px drop) on every button, so taps feel physical. Tailwind
// v4's translate-y sets the `translate` property, so that's what transitions.
const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap border transition-[background-color,color,text-decoration-color,translate] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:active:translate-y-0'

// Softer corners on phones (thumb-sized, app-like), tighter on desktop.
const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 rounded-md px-3 text-sm',
  md: 'h-11 rounded-[10px] px-[18px] text-[15px] md:rounded-md',
  lg: 'h-14 rounded-2xl px-7 text-[16px] md:h-[52px] md:rounded-md',
}

// A text button is a link-styled action: no box, an underline, a 44px hit area.
const TEXT_BUTTON_SIZE = 'min-h-11 px-0 text-[15px]'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'font-semibold border-transparent bg-accent text-accent-ink hover:bg-accent-hover disabled:bg-surface-2 disabled:text-subtle',
  secondary: 'font-semibold border-line bg-surface text-ink hover:bg-surface-2 disabled:opacity-60',
  outline:
    'font-semibold border-accent-text bg-transparent text-accent-text hover:bg-accent-soft disabled:opacity-50',
  ghost:
    'font-semibold border-transparent bg-transparent text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50',
  text: 'border-transparent bg-transparent font-medium text-muted underline decoration-line underline-offset-[5px] hover:text-accent-text hover:decoration-accent-text disabled:opacity-50',
}

export function buttonClass({
  variant = 'primary',
  size = 'md',
  className = '',
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  const sizing = variant === 'text' ? TEXT_BUTTON_SIZE : BUTTON_SIZES[size]
  return `${BUTTON_BASE} ${sizing} ${BUTTON_VARIANTS[variant]} ${className}`
}

type ButtonStyle = { variant?: ButtonVariant; size?: ButtonSize }

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & ButtonStyle) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={buttonClass({ variant, size, className })} {...props} />
}

export const cardClass = 'rounded-[14px] border border-line-soft bg-surface'

// The raised "sheet": reserved for the one thing on a screen that matters most.
export const sheetClass = 'rounded-[4px] bg-surface shadow-sheet'

// 16px on phones: iOS Safari zooms the page into any smaller input on focus.
export const inputClass =
  'w-full min-h-11 rounded-[10px] border border-line bg-surface px-3 text-[16px] font-normal text-ink placeholder:text-subtle disabled:opacity-60 md:text-[15px]'

export const textareaClass = `${inputClass} py-3 leading-relaxed`

export type HeadingLevel = 2 | 3 | 4

// A ruled editorial section: ink hairline on top, serif head, content below.
// With as="fieldset" the visible head is the group's <legend>, so grouped
// controls get one announcement, not a heading plus a hidden legend.
export function FormSection({
  title,
  level = 2,
  as = 'section',
  children,
}: {
  title: ReactNode
  level?: HeadingLevel
  as?: 'section' | 'fieldset'
  children: ReactNode
}) {
  const Heading = `h${level}` as 'h2' | 'h3' | 'h4'
  const head = <Heading className="serif text-[26px] leading-tight md:text-[28px]">{title}</Heading>
  const rule = 'border-t border-ink pt-5'
  if (as === 'fieldset') {
    return (
      <fieldset className={`flex flex-col gap-5 ${rule}`}>
        <legend className="float-left mb-5 w-full p-0">{head}</legend>
        {children}
      </fieldset>
    )
  }
  return (
    <section className={`flex flex-col gap-5 ${rule}`}>
      {head}
      {children}
    </section>
  )
}

// Label, hint, control, error. The hint and error sit outside the <label> and
// are linked with aria-describedby, so the control's accessible name stays
// just its label (screen readers hear "Sport", then the hint or error).
export function Field({
  label,
  hint,
  error,
  children,
  className = '',
}: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  children: ReactNode
  className?: string
}) {
  const id = useId()
  const only = Children.count(children) === 1 ? Children.toArray(children)[0] : null
  const control = isValidElement<{ id?: string }>(only) ? only : null
  const controlId = control?.props.id ?? `${id}-control`
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`flex flex-col gap-1.5 text-sm font-semibold text-ink ${className}`}>
      <label htmlFor={control ? controlId : undefined}>{label}</label>
      {hint && (
        <span id={hintId} className="text-[13px] leading-snug font-normal text-muted">
          {hint}
        </span>
      )}
      {control
        ? cloneElement(control as React.ReactElement<Record<string, unknown>>, {
            id: controlId,
            'aria-describedby': describedBy,
            'aria-invalid': error ? true : undefined,
          })
        : children}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}

export function FieldError({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-[13px] font-medium text-warn">
      <AlertIcon size={16} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  )
}

// Info: neutral slate with an icon (guidance, reminders). Error: Terracotta.
export function Notice({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: 'info' | 'error'
  title?: ReactNode
  children?: ReactNode
  className?: string
}) {
  const error = tone === 'error'
  const Icon = error ? AlertIcon : InfoIcon
  return (
    <div
      role={error ? 'alert' : 'note'}
      className={`flex gap-3 rounded-xl p-4 text-sm leading-relaxed text-ink ${
        error ? 'bg-warn-soft' : 'bg-wait-soft'
      } ${className}`}
    >
      <Icon className={`mt-0.5 shrink-0 ${error ? 'text-warn' : 'text-wait'}`} />
      <div className="flex min-w-0 flex-col gap-2">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  )
}

const CHIP_TONES: Record<StageTone, string> = {
  move: 'bg-accent-soft text-accent-text',
  draft: 'text-muted ring-1 ring-inset ring-line',
  wait: 'bg-wait-soft text-wait',
  nego: 'bg-nego-soft text-nego',
  agreed: 'bg-agreed-soft text-agreed',
  closed: 'bg-surface-2 text-muted',
  warn: 'bg-warn-soft text-warn',
}

export function Chip({ tone, children }: { tone: StageTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-[26px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap ${CHIP_TONES[tone]}`}
    >
      {tone === 'warn' ? (
        <AlertIcon size={14} strokeWidth={2.2} />
      ) : (
        <span aria-hidden="true" className="size-[7px] rounded-full bg-current" />
      )}
      {children}
    </span>
  )
}

export function StageChip({ status }: { status: DealStatus }) {
  const stage = dealStage(status)
  return <Chip tone={stage.tone}>{stage.label}</Chip>
}

type BrandMarkSize = 'sm' | 'md' | 'lg' | 'xl'

const BRAND_MARK_SIZES: Record<BrandMarkSize, string> = {
  sm: 'size-9 rounded-[8px] text-[15px]',
  md: 'size-11 rounded-[10px] text-[18px]',
  lg: 'size-[52px] rounded-[12px] text-[21px]',
  xl: 'size-[72px] rounded-[16px] text-[30px]',
}

// Pixel edge per size, for the logo <img> width/height.
const BRAND_MARK_PX: Record<BrandMarkSize, number> = { sm: 36, md: 44, lg: 52, xl: 72 }

// A brand's mark: its stored logo on a white tile when discovery found one,
// otherwise (or if the logo fails to load) its initials on a deep color keyed
// to its name, so a brand looks the same on every screen. The inset ring
// keeps the darkest marks visible on the dark-mode background. Decorative:
// the brand's name is always next to it.
export function BrandMark({
  name,
  size = 'md',
  logoPath,
}: {
  name: string
  size?: BrandMarkSize
  logoPath?: string | null
}) {
  const initials = (
    <span
      aria-hidden="true"
      style={{ backgroundColor: brandMarkColor(name) }}
      className={`grid shrink-0 place-items-center font-display font-bold text-white ring-1 ring-white/10 ring-inset ${BRAND_MARK_SIZES[size]}`}
    >
      {brandInitials(name)}
    </span>
  )
  const src = brandLogoUrl(logoPath)
  if (!src) return initials
  return (
    <BrandLogoImage
      key={src}
      src={src}
      px={BRAND_MARK_PX[size]}
      className={BRAND_MARK_SIZES[size]}
      fallback={initials}
    />
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div className="flex max-w-2xl flex-col gap-2.5">
        <h1 className="display text-[44px] sm:text-[52px]">{title}</h1>
        {description && <p className="text-[17px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </header>
  )
}

// The rookie card and the name. Takes the text color and size around it.
export function LogoLockup({ className = '' }: { className?: string }) {
  return (
    <span className={`display flex items-center gap-[0.34em] whitespace-nowrap ${className}`}>
      <svg viewBox={LOGO_MARK.viewBox} aria-hidden="true" className="h-[1.3em] w-auto shrink-0">
        <path d={LOGO_MARK.path} transform={LOGO_MARK.transform} fill="currentColor" fillRule="evenodd" />
      </svg>
      Rookie Pitch
    </span>
  )
}

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex min-h-11 items-center text-ink no-underline">
      <LogoLockup className="text-[18px] min-[375px]:text-[22px] md:text-[24px]" />
    </Link>
  )
}
