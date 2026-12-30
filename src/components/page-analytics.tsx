'use client'

import { usePathname } from 'next/navigation'
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react'
import { analyticsPath, analyticsUrl } from '@/lib/analytics-url'

const withoutIds = (event: BeforeSendEvent) => ({ ...event, url: analyticsUrl(event.url) })

// Anonymous page counts (Vercel Web Analytics: no cookies, no form contents).
// The script is served from our own domain, so the CSP doesn't change. Ids and
// query strings are removed before anything is sent; the package's Next.js
// version always passes the full path along, so this uses the React one.
export function PageAnalytics() {
  const path = analyticsPath(usePathname())
  return (
    <Analytics
      route={path}
      path={path}
      beforeSend={withoutIds}
      framework="next"
      // Set by Vercel when it serves the script from a different path.
      basePath={process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_BASEPATH}
      configString={process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG}
    />
  )
}
