import { describe, expect, it } from 'vitest'
import { needsSecondStep, verifyPath } from '@/lib/second-step'

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`
const on = { factors: [{ status: 'verified' }] }

describe('needsSecondStep', () => {
  it('asks only when it is turned on and this session has not done it', () => {
    expect(needsSecondStep(on, token({ aal: 'aal1' }))).toBe(true)
    expect(needsSecondStep(on, token({ aal: 'aal2' }))).toBe(false)
    expect(needsSecondStep({ factors: [{ status: 'unverified' }] }, token({ aal: 'aal1' }))).toBe(false)
    expect(needsSecondStep({}, token({ aal: 'aal1' }))).toBe(false)
  })

  it('asks when the token is missing or unreadable', () => {
    expect(needsSecondStep(on, undefined)).toBe(true)
    expect(needsSecondStep(on, 'nonsense')).toBe(true)
    expect(needsSecondStep(on, token({}))).toBe(true)
  })
})

describe('verifyPath', () => {
  it('remembers where they were headed', () => {
    expect(verifyPath('/reset-password', '')).toBe('/verify?next=%2Freset-password')
    expect(verifyPath('/brands', '?match=1')).toBe('/verify?next=%2Fbrands%3Fmatch%3D1')
  })
})
