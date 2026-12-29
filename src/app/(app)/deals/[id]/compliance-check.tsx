import { ChevronDownIcon } from '@/components/icons'
import type { ComplianceCheck as Check } from '@/lib/deal-compliance'

// One line until the deal is agreed, so it doesn't push the draft down the
// page; open once agreed, when the steps are the athlete's next move. Keyed by
// the caller so agreeing opens it without a reload.
export function ComplianceCheck({ check }: { check: Check }) {
  return (
    // Once agreed it sits right under AgreedMoment, whose bottom rule is its top.
    <details
      open={check.agreed}
      className={`group border-b border-line ${check.agreed ? '' : 'border-t'}`}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden">
        <h2 className="flex flex-wrap items-baseline gap-x-3">
          <span className="serif text-[22px] md:text-[26px]">{check.heading}</span>
          <span className="text-sm text-muted">{check.steps.length} quick checks</span>
        </h2>
        <ChevronDownIcon className="shrink-0 text-muted group-open:rotate-180" />
      </summary>
      <ol role="list" className="border-t border-line-soft">
        {check.steps.map((step, i) => (
          <li key={step.id} className="flex gap-4 border-b border-line-soft py-4">
            <span aria-hidden="true" className="display w-6 shrink-0 text-[26px] text-subtle tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0 max-w-[62ch]">
              <h3 className="text-[15px] font-semibold text-ink">{step.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{step.body}</p>
              {step.link && (
                <a
                  href={step.link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-[15px] font-medium text-ink underline decoration-line underline-offset-[5px] hover:text-accent-text"
                >
                  {step.link.label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="py-4 text-[13px] leading-relaxed text-muted">{check.disclaimer}</p>
    </details>
  )
}
