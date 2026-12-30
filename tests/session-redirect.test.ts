import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// The proxy's redirects, with Supabase stubbed: getUser() refreshes the
// session the way the real client does, by handing new cookies to setAll.
const { state } = vi.hoisted(() => ({ state: { user: null as object | null, aal: 'aal1' } }))
vi.mock('@supabase/ssr', () => ({
  createServerClient: (
    _url: string,
    _key: string,
    { cookies }: { cookies: { setAll: (c: object[]) => void } },
  ) => ({
    auth: {
      getUser: async () => {
        cookies.setAll([{ name: 'sb-session', value: 'refreshed', options: { path: '/' } }])
        return { data: { user: state.user } }
      },
      getSession: async () => ({
        data: { session: { access_token: `h.${btoa(JSON.stringify({ aal: state.aal }))}.s` } },
      }),
    },
  }),
}))

import { updateSession } from '@/lib/supabase/session'

const visit = (path: string) => updateSession(new NextRequest(`https://app.test${path}`))

describe('two-step login redirect', () => {
  beforeEach(() => {
    state.user = { factors: [{ status: 'verified' }] }
    state.aal = 'aal1'
  })

  it('sends a password-only session to the code page, keeping its refreshed cookies', async () => {
    const res = await visit('/brands?match=1')
    expect(res.headers.get('location')).toBe('https://app.test/verify?next=%2Fbrands%3Fmatch%3D1')
    expect(res.cookies.get('sb-session')?.value).toBe('refreshed')
  })

  it('leaves the code page, public pages and finished logins alone', async () => {
    expect((await visit('/verify')).headers.get('location')).toBeNull()
    expect((await visit('/privacy')).headers.get('location')).toBeNull()
    state.aal = 'aal2'
    expect((await visit('/brands')).headers.get('location')).toBeNull()
  })
})
