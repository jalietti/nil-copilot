import { InfoIcon } from '@/components/icons'
import type { DealVisaReminder } from '@/lib/visa-guidance'

// One compact line: the guidance and the not-legal-advice disclaimer, said once.
export function VisaNote({ reminder }: { reminder: DealVisaReminder }) {
  return (
    <p className="flex max-w-[820px] items-start gap-3 text-[13px] leading-relaxed text-muted md:text-[14px]">
      <InfoIcon size={18} className="mt-0.5 shrink-0 text-wait" aria-hidden="true" />
      <span>
        <strong className="font-semibold text-ink">Visa check.</strong>{' '}
        <span>{reminder.message}</span> <span>{reminder.disclaimer}</span>
      </span>
    </p>
  )
}
