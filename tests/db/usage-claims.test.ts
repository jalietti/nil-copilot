import { beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { as, createTestDb, signUp } from './harness'

// 0018: spend limits, and size and row limits on what a signed-in user can
// write straight to the database.

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const BRAND = '00000000-0000-4000-8000-0000000000b1'
let db: PGlite

beforeEach(async () => {
  db = await createTestDb()
  await signUp(db, A)
  await signUp(db, B)
  await db.query(`insert into brands (id, domain, name) values ($1, 'ridgeline.test', 'Ridgeline')`, [BRAND])
})

async function claim(uid: string, source: string, athleteCap: number, globalCap: number) {
  const { rows } = await db.query<{ result: string }>('select claim_usage($1, $2, $3, $4) as result', [
    uid,
    source,
    athleteCap,
    globalCap,
  ])
  return rows[0].result
}

describe('open signup', () => {
  it('creates a profile without an invite code', async () => {
    const { rows } = await db.query('select invite_code from profiles where id = $1', [A])
    expect(rows).toEqual([{ invite_code: null }])
  })
})

describe('claim_usage', () => {
  it('runs as the service role, which is how the app calls it', async () => {
    const { rows } = await as(db, 'service_role', null, (tx) =>
      tx.query(`select claim_usage($1, 'draft', 1, 1) as result`, [A]),
    )
    expect(rows).toEqual([{ result: 'ok' }])
  })

  it('stops an athlete at their own cap without affecting others', async () => {
    expect(await claim(A, 'draft', 2, 10)).toBe('ok')
    expect(await claim(A, 'draft', 2, 10)).toBe('ok')
    expect(await claim(A, 'draft', 2, 10)).toBe('athlete_cap')
    expect(await claim(B, 'draft', 2, 10)).toBe('ok')
  })

  it('stops everyone at the site-wide cap', async () => {
    expect(await claim(A, 'discovery', 5, 1)).toBe('ok')
    expect(await claim(B, 'discovery', 5, 1)).toBe('global_cap')
    expect(await claim(B, 'interview', 5, 1)).toBe('ok')
  })

  it('a refused claim uses nothing up, and claims expire after 24 hours', async () => {
    await claim(A, 'draft', 1, 10)
    await claim(A, 'draft', 1, 10)
    expect((await db.query('select 1 from usage_claims')).rows).toHaveLength(1)
    await db.exec(`update usage_claims set created_at = now() - interval '25 hours'`)
    expect(await claim(A, 'draft', 1, 1)).toBe('ok')
  })
})

describe('limits on direct writes', () => {
  const asA = <T>(fn: Parameters<typeof as<T>>[3]) => as(db, 'authenticated', A, fn)

  it.each([
    ['a profile name', `update profiles set full_name = repeat('x', 201)`],
    ['a school', `update profiles set school = repeat('x', 201)`],
    [
      'interview answers',
      `insert into interviews (athlete_id, interests) values ('${A}', jsonb_build_array(repeat('x', 10001)))`,
    ],
    ['a voice profile', `insert into interviews (athlete_id, voice_profile) values ('${A}', repeat('x', 4001))`],
  ])('rejects oversized %s', async (_name, sql) => {
    await expect(asA((tx) => tx.query(sql))).rejects.toThrow(/check constraint/)
  })

  it('rejects an oversized message and a 201st message in one deal', async () => {
    const { rows } = await db.query<{ id: string }>(
      'insert into deals (athlete_id, brand_id) values ($1, $2) returning id',
      [A, BRAND],
    )
    const insert = `insert into messages (deal_id, direction, content) values ($1, 'inbound_pasted', $2)`
    await expect(asA((tx) => tx.query(insert, [rows[0].id, 'x'.repeat(20001)]))).rejects.toThrow(
      /check constraint/,
    )
    await db.query(
      `insert into messages (deal_id, direction, content)
         select $1, 'inbound_pasted', 'hi' from generate_series(1, 200)`,
      [rows[0].id],
    )
    await expect(asA((tx) => tx.query(insert, [rows[0].id, 'one more']))).rejects.toThrow(
      /message_limit_reached/,
    )
  })

  it('counts moved and rewritten messages, and caps one person’s total', async () => {
    const { rows: deals } = await db.query<{ id: string }>(
      'insert into deals (athlete_id, brand_id) values ($1, $2), ($1, $2) returning id',
      [A, BRAND],
    )
    const [full, other] = deals.map((d) => d.id)
    await db.query(
      `insert into messages (deal_id, direction, content)
         select $1, 'inbound_pasted', 'hi' from generate_series(1, 200)`,
      [full],
    )
    const { rows } = await db.query<{ id: string }>(
      `insert into messages (deal_id, direction, content) values ($1, 'outbound_draft', 'hi') returning id`,
      [other],
    )
    await expect(
      asA((tx) => tx.query('update messages set deal_id = $1 where id = $2', [full, rows[0].id])),
    ).rejects.toThrow(/message_limit_reached/)
    // Random text, because the database compresses repeated characters.
    const fill = `(select jsonb_build_array(string_agg(md5(random()::text || g), '')) from generate_series(1, 6000) g where m.id is not null)`
    await expect(
      asA((tx) => tx.query(`update messages m set previous_versions = ${fill} where deal_id = $1`, [full])),
    ).rejects.toThrow(/message_storage_limit_reached/)
    await asA((tx) => tx.query(`update messages set content = 'edited' where id = $1`, [rows[0].id]))
  })

  it('allows one interview per athlete', async () => {
    await db.query('insert into interviews (athlete_id) values ($1)', [A])
    await expect(asA((tx) => tx.query('insert into interviews (athlete_id) values ($1)', [A]))).rejects.toThrow(
      /unique constraint/,
    )
  })
})
