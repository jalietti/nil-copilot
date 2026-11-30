import Link from 'next/link'
import { AlertIcon } from '@/components/icons'
import { BrandMark } from '@/components/ui'

export interface MatchRowData {
  id: string
  rank: number
  name: string
  logoPath: string | null
  description: string | null
  isNew: boolean
  selected: boolean
  fitCount: number
  interestTotal: number
  hasEmail: boolean
}

const pad = (n: number) => String(n).padStart(2, '0')

// The ranked list: one link per match, newest first. The selected row is
// marked with aria-current and the report beside it follows ?match=.
export function MatchList({ rows, children }: { rows: MatchRowData[]; children?: React.ReactNode }) {
  return (
    <ol aria-label="Matches" className="m-0 list-none p-0">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            href={`/brands?match=${row.id}`}
            scroll={false}
            aria-current={row.selected ? 'true' : undefined}
            className={`grid min-h-[76px] grid-cols-[26px_44px_minmax(0,1fr)] items-center gap-3 border-b border-line-soft py-4 text-ink no-underline transition-colors active:bg-surface-2 xl:grid-cols-[28px_40px_minmax(0,1fr)] xl:gap-3.5 xl:rounded-[4px] xl:px-3.5 xl:hover:bg-surface-2 ${
              row.selected ? 'xl:bg-surface xl:shadow-[0_1px_0_var(--line)]' : ''
            }`}
          >
            <span
              className={`display text-xl tabular-nums xl:text-[22px] ${
                row.selected ? 'text-accent-text' : 'text-subtle'
              }`}
            >
              {pad(row.rank)}
            </span>
            <BrandMark name={row.name} size="md" logoPath={row.logoPath} />
            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold">{row.name}</span>
                {row.isNew && (
                  <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold tracking-wide text-accent-text uppercase">
                    New
                  </span>
                )}
              </span>
              {row.description && (
                <span className="hidden truncate text-[13px] text-subtle xl:block">{row.description}</span>
              )}
              <span className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-subtle xl:hidden">
                {row.fitCount > 0 && (
                  <>
                    <span>
                      Fits {row.fitCount} of {row.interestTotal}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                {row.hasEmail ? (
                  <span>email found</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-warn">
                    <AlertIcon size={14} className="shrink-0" />
                    no email found yet
                  </span>
                )}
              </span>
            </span>
          </Link>
        </li>
      ))}
      {children}
    </ol>
  )
}
