import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isPublicPath } from '../public-paths'
import { VERIFY_PATH, needsSecondStep, verifyPath } from '../second-step'
import type { Database } from './types'

// Refreshes the auth session on every request. Called from src/proxy.ts
// (Next 16's replacement for middleware.ts). `forwardHeaders` are added to the
// request passed on to rendering (the CSP nonce); they're applied after any
// refreshed session cookies so those still reach server components.
export async function updateSession(
  request: NextRequest,
  forwardHeaders: Record<string, string> = {},
) {
  const next = () => {
    const headers = new Headers(request.headers)
    for (const [key, value] of Object.entries(forwardHeaders)) headers.set(key, value)
    return NextResponse.next({ request: { headers } })
  }
  let response = next()

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = next()
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Do not run code between createServerClient and getUser() — a bug here
  // makes sessions randomly drop.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user && !isPublicPath(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  const { pathname, search } = request.nextUrl
  if (user && pathname !== VERIFY_PATH && !isPublicPath(pathname)) {
    const { data } = await supabase.auth.getSession()
    if (needsSecondStep(user, data.session?.access_token)) {
      const redirect = NextResponse.redirect(new URL(verifyPath(pathname, search), request.url))
      // getUser() may have just refreshed the session. Dropping the new cookies
      // would sign them out.
      response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
      return redirect
    }
  }

  return response
}
