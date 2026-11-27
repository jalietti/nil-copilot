'use client'

import { useEffect, useRef } from 'react'

// Below xl the list and the report show one at a time (no split view).
const PHONE_QUERY = '(max-width: 1279px)'

// Moves scroll and focus when the selected match changes. Phones swap between
// the list and a full-screen report, so they land at the top and focus the
// report heading (or the list on the way back). On desktop only a lost focus
// (the clicked button unmounted, e.g. after "Not for me") is rescued.
export function ReportNavigation({ matchId, reportOnly }: { matchId: string | null; reportOnly: boolean }) {
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const phone = window.matchMedia(PHONE_QUERY).matches
    const focusLost = !document.activeElement || document.activeElement === document.body
    if (phone) window.scrollTo(0, 0)
    const target = phone && !reportOnly ? 'match-list' : 'report-title'
    if (phone ? reportOnly || focusLost : focusLost) {
      document.getElementById(target)?.focus({ preventScroll: true })
    }
  }, [matchId, reportOnly])

  return null
}
