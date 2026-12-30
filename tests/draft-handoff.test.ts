import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearHandedOff, isHandedOff, markHandedOff, subscribeHandoff } from '@/lib/draft-handoff'

function fakeStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('draft handoff', () => {
  it('remembers only the draft that was opened', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    markHandedOff('a')
    expect(isHandedOff('a')).toBe(true)
    expect(isHandedOff('b')).toBe(false)
  })

  it('survives a page reload', async () => {
    vi.stubGlobal('localStorage', fakeStorage())
    markHandedOff('reloaded')
    vi.resetModules()
    const fresh = await import('@/lib/draft-handoff')
    expect(fresh.isHandedOff('reloaded')).toBe(true)
  })

  it('forgets a draft once it is cleared', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    markHandedOff('c')
    clearHandedOff('c')
    expect(isHandedOff('c')).toBe(false)
  })

  it('still works for this visit when the browser blocks storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked })
    expect(isHandedOff('d')).toBe(false)
    markHandedOff('d')
    expect(isHandedOff('d')).toBe(true)
    clearHandedOff('d')
    expect(isHandedOff('d')).toBe(false)
  })

  it('tells the page when it changes, until unsubscribed', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    const listener = vi.fn()
    const unsubscribe = subscribeHandoff(listener)
    markHandedOff('e')
    clearHandedOff('e')
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
    markHandedOff('e')
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
