import { dealProgress, type DealStepState } from '@/lib/deal-stage'
import type { DealStatus } from '@/lib/supabase/types'

const SEGMENT: Record<DealStepState, string> = {
  done: 'bg-ink',
  current: 'bg-accent',
  next: 'bg-line',
  muted: 'bg-line-soft',
}

const LABEL: Record<DealStepState, string> = {
  done: 'text-muted',
  current: 'font-semibold text-accent-text',
  next: 'text-subtle',
  muted: 'text-subtle',
}

// Four thin segments. Desktop labels every step; phones show the current step
// and "Step N of 4" under the bar. Dead mutes all segments; agreed/closed
// fill them all.
export function StageStepper({ status }: { status: DealStatus }) {
  const steps = dealProgress(status)
  const currentIndex = steps.findIndex((s) => s.state === 'current')
  const allDone = steps.every((s) => s.state === 'done')
  const dead = status === 'dead'

  const mobileLabel = dead ? 'Closed out' : allDone ? 'Agreed' : steps[currentIndex]?.label
  const mobileCount = dead
    ? ''
    : allDone
      ? `Step ${steps.length} of ${steps.length}`
      : `Step ${currentIndex + 1} of ${steps.length}`

  return (
    <div>
      <ol
        aria-label="Deal stage"
        className="grid gap-1 md:gap-1.5"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((step) => (
          <li key={step.label} aria-current={step.state === 'current' ? 'step' : undefined}>
            <div aria-hidden="true" className={`h-[3px] ${SEGMENT[step.state]}`} />
            <span
              className={`mt-2.5 text-[13px] sr-only md:not-sr-only md:block ${LABEL[step.state]}`}
            >
              {step.label}
              {step.state === 'done' && <span className="sr-only">, done</span>}
            </span>
          </li>
        ))}
      </ol>
      <p aria-hidden="true" className="mt-2 flex justify-between text-[13px] md:hidden">
        <span className={dead ? 'text-subtle' : 'font-semibold text-accent-text'}>
          {mobileLabel}
        </span>
        <span className="text-subtle tabular-nums">{mobileCount}</span>
      </p>
    </div>
  )
}
