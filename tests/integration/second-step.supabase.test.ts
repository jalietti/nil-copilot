import { randomBytes, randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'
import { totpCode } from '../totp'

// Two-step login through real Supabase Auth: what someone who stole a password
// can do with it, talking to the API directly and skipping our pages.

const url = process.env.API_URL!
const anonKey = process.env.ANON_KEY!
const noSession = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient<Database>(url, process.env.SERVICE_ROLE_KEY!, noSession)

const email = `two-step-${randomUUID()}@example.test`
const password = randomBytes(18).toString('base64url')
let owner: SupabaseClient<Database>
let thief: SupabaseClient<Database>
let userId = ''
let factorId = ''

async function logIn() {
  const client = createClient<Database>(url, anonKey, noSession)
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
  return client
}

const names = async (client: SupabaseClient<Database>) =>
  (await client.from('profiles').select('full_name').throwOnError()).data

beforeAll(async () => {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  userId = data.user.id
  owner = await logIn()
  await owner.from('profiles').update({ full_name: 'Bea' }).eq('id', userId).throwOnError()

  const enrolled = await owner.auth.mfa.enroll({ factorType: 'totp' })
  if (enrolled.error) throw enrolled.error
  factorId = enrolled.data.id
  // Setup not finished yet: the password still works on its own.
  expect(await names(owner)).toEqual([{ full_name: 'Bea' }])
  const verified = await owner.auth.mfa.challengeAndVerify({
    factorId,
    code: totpCode(enrolled.data.totp.secret),
  })
  if (verified.error) throw verified.error
  thief = await logIn()
}, 30_000)

describe('with only the password', () => {
  it('reads nothing and changes nothing', async () => {
    expect(await names(thief)).toEqual([])
    await thief.from('profiles').update({ full_name: 'changed' }).eq('id', userId)
    expect(await names(owner)).toEqual([{ full_name: 'Bea' }])
  })

  it('cannot change the password', async () => {
    const { error } = await thief.auth.updateUser({ password: randomBytes(18).toString('base64url') })
    expect(error?.code).toBe('insufficient_aal')
  })

  it('cannot remove the authenticator, or add one of their own', async () => {
    expect((await thief.auth.mfa.unenroll({ factorId })).error?.code).toBe('insufficient_aal')
    const added = await thief.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'mine' })
    expect(added.error?.code).toBe('insufficient_aal')
  })

  it('a wrong code does not help', async () => {
    const { error } = await thief.auth.mfa.challengeAndVerify({ factorId, code: '000000' })
    expect(error?.code).toBe('mfa_verification_failed')
    expect(await names(thief)).toEqual([])
  })
})

it('with the code, everything is back; turning it off goes back to the password', async () => {
  expect(await names(owner)).toEqual([{ full_name: 'Bea' }])
  expect((await owner.auth.mfa.unenroll({ factorId })).error).toBeNull()
  expect(await names(await logIn())).toEqual([{ full_name: 'Bea' }])
})
