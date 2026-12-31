import type { ReactNode } from 'react'
import { AlertIcon, CheckIcon } from '@/components/icons'
import type { InterestFit } from '@/lib/interest-fit'

// Pieces of a scouting report shared by the real one and the public sample.

// `rule` picks the top rule: the ink rule marks the first row of the grid.
export function ReportSection({
  title,
  rule = 'soft',
  children,
}: {
  title: string
  rule?: 'ink' | 'ink-lg' | 'soft'
  children: ReactNode
}) {
  const ruleClass = {
    ink: 'border-ink',
    'ink-lg': 'border-line-soft xl:border-ink',
    soft: 'border-line-soft',
  }[rule]
  return (
    <section className={`border-t pt-3.5 ${ruleClass}`}>
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      {children}
    </section>
  )
}

// Not found on the page isn't a no, and never looked for isn't "not found".
const FIT_LABELS: Record<InterestFit['status'], string> = {
  fits: 'Fits',
  conflicts: 'Doesn’t fit',
  not_mentioned: 'Not mentioned on their homepage',
  unchecked: 'Not checked',
}

const FIT_COLORS: Record<InterestFit['status'], string> = {
  fits: 'font-semibold text-agreed',
  conflicts: 'font-semibold text-warn',
  not_mentioned: 'text-subtle',
  unchecked: 'text-subtle',
}

export function FitList({ fits }: { fits: InterestFit[] }) {
  return (
    <ul className="m-0 mt-1.5 list-none p-0">
      {fits.map(({ interest, status, proof }) => {
        const known = status === 'fits' || status === 'conflicts'
        return (
          <li key={interest} className="border-b border-line-soft py-2.5 text-[15px] last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <span className={known ? 'text-ink' : 'text-subtle'}>{interest}</span>
              <span className={`ml-auto flex items-center gap-1.5 text-right ${FIT_COLORS[status]}`}>
                {status === 'fits' && <CheckIcon size={16} strokeWidth={3} />}
                {status === 'conflicts' && <AlertIcon size={16} />}
                {FIT_LABELS[status]}
              </span>
            </div>
            {proof && (
              <p className="mt-0.5 text-[13px] leading-snug break-words text-muted">Their site: “{proof}”</p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
