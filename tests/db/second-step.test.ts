import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { as, createTestDb, signUp } from './harness'

// 0019: once someone turns on two-step login, a session that only knows the
// password reads and writes nothing, even straight through the API.

const ON = '00000000-0000-4000-8000-00000000000a'
const OFF = '00000000-0000-4000-8000-00000000000b'
const HALF_SET_UP = '00000000-0000-4000-8000-00000000000c'
const BRAND = '00000000-0000-4000-8000-0000000000b1'
const TABLES = ['profiles', 'interviews', 'brand_matches', 'deals', 'messages', 'discovery_runs']

let db: PGlite

beforeAll(async () => {
  db = await createTestDb()
  await db.query(`insert into brands (id, domain, name) values ($1, 'shared.test', 'Shared')`, [BRAND])
  for (const id of [ON, OFF, HALF_SET_UP]) {
    await signUp(db, id)
    await db.query('insert into interviews (athlete_id) values ($1)', [id])
    await db.query('insert into brand_matches (athlete_id, brand_id) values ($1, $2)', [id, BRAND])
    await db.query('insert into discovery_runs (athlete_id) values ($1)', [id])
    const { rows } = await db.query<{ id: string }>(
      'insert into deals (athlete_id, brand_id) values ($1, $2) returning id',
      [id, BRAND],
    )
    await db.query(`insert into messages (deal_id, direction, content) values ($1, 'outbound_draft', 'x')`, [
      rows[0].id,
    ])
  }
  await db.query(
    `insert into auth.mfa_factors (user_id, status) values ($1, 'verified'), ($2, 'unverified')`,
    [ON, HALF_SET_UP],
  )
})

const count = (uid: string, table: string, aal: 'aal1' | 'aal2') =>
  as(
    db,
    'authenticated',
    uid,
    async (tx) => (await tx.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n,
    aal,
  )

describe('with two-step login on', () => {
  it.each(TABLES)('%s: hidden after the password alone, visible after the code', async (table) => {
    expect(await count(ON, table, 'aal1')).toBe(0)
    expect(await count(ON, table, 'aal2')).toBe(1)
  })

  it('the password alone cannot write', async () => {
    await as(db, 'authenticated', ON, async (tx) => {
      const update = await tx.query(`update profiles set full_name = 'x' where id = $1`, [ON])
      expect(update.affectedRows ?? 0).toBe(0)
      await expect(
        tx.query('insert into deals (athlete_id, brand_id) values ($1, $2)', [ON, BRAND]),
      ).rejects.toThrow(/row-level security/)
    })
  })
})

describe('without it', () => {
  it.each(TABLES)('%s: nothing changes, including for a setup never finished', async (table) => {
    expect(await count(OFF, table, 'aal1')).toBe(1)
    expect(await count(HALF_SET_UP, table, 'aal1')).toBe(1)
  })
})

it('signed-out visitors cannot call the check', async () => {
  await expect(as(db, 'anon', null, (tx) => tx.query('select second_step_done()'))).rejects.toThrow(
    /permission denied/,
  )
})

// A new table with athlete data needs the policy too.
it('every table a signed-in person can read by owner has the policy', async () => {
  const { rows } = await db.query<{ tablename: string }>(
    `select distinct tablename from pg_policies p
      where schemaname = 'public' and permissive = 'PERMISSIVE' and tablename <> 'brands'
        and not exists (select 1 from pg_policies r
          where r.schemaname = 'public' and r.tablename = p.tablename and r.permissive = 'RESTRICTIVE'
            and r.cmd = 'ALL' and r.qual like '%second_step_done%')`,
  )
  expect(rows).toEqual([])
})
