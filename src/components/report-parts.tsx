import type { ReactNode } from 'react'
import { CheckIcon } from '@/components/icons'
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

export function FitList({ fits }: { fits: InterestFit[] }) {
  return (
    <ul className="m-0 mt-1.5 list-none p-0">
      {fits.map(({ interest, fits: fit }) => (
        <li
          key={interest}
          className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-line-soft py-2 text-[15px] last:border-b-0"
        >
          <span className={fit ? 'text-ink' : 'text-subtle'}>{interest}</span>
          {fit ? (
            <span className="ml-auto flex shrink-0 items-center gap-1.5 font-semibold text-agreed">
              <CheckIcon size={16} strokeWidth={3} />
              Fits
            </span>
          ) : (
            <span className="ml-auto shrink-0 text-subtle">Not mentioned</span>
          )}
        </li>
      ))}
    </ul>
  )
}
