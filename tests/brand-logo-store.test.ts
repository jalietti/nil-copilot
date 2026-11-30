import { describe, expect, it, vi } from 'vitest'
import { checkBrandLogo, type LogoStore } from '@/lib/brand-logo-store'
import type { BrandLogoResult } from '@/lib/brand-logo'

const BRAND = { id: 'b1', domain: 'ridgeline.test' }
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47])

function store(overrides: Partial<LogoStore> = {}) {
  return {
    upload: vi.fn<LogoStore['upload']>(async () => {}),
    markChecked: vi.fn<LogoStore['markChecked']>(async () => {}),
    ...overrides,
  }
}
const found = async (): Promise<BrandLogoResult> => ({
  logo: { bytes: PNG, contentType: 'image/png', ext: 'png' },
  skipped: [],
})

describe('checkBrandLogo', () => {
  const quiet = () => ({ report: vi.fn(), flush: vi.fn(async () => {}) })

  it('uploads the logo at <brand id>.<ext> and records the path', async () => {
    const s = store()
    const outcome = await checkBrandLogo(BRAND, { store: s, fetchLogo: found, ...quiet() })
    expect(s.upload).toHaveBeenCalledWith('b1.png', PNG, 'image/png')
    expect(s.markChecked).toHaveBeenCalledWith('b1', 'b1.png')
    expect(outcome).toEqual({ logoPath: 'b1.png', skipped: [], failed: false })
  })

  it('marks the brand checked with no path when nothing usable was found', async () => {
    const s = store()
    const fetchLogo = async () => ({ logo: null, skipped: ['https://ridgeline.test/: HTTP 403'] })
    const outcome = await checkBrandLogo(BRAND, { store: s, fetchLogo, ...quiet() })
    expect(s.upload).not.toHaveBeenCalled()
    expect(s.markChecked).toHaveBeenCalledWith('b1', null)
    expect(outcome.skipped).toHaveLength(1)
  })

  it('never throws: a failed upload is reported, flushed, and left unchecked to retry', async () => {
    const deps = quiet()
    const s = store({ upload: vi.fn(async () => Promise.reject(new Error('storage down'))) })
    const outcome = await checkBrandLogo(BRAND, { store: s, fetchLogo: found, ...deps })
    expect(deps.report).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ step: 'brand-logo' }))
    expect(deps.flush).toHaveBeenCalledTimes(1)
    expect(s.markChecked).not.toHaveBeenCalled()
    expect(outcome).toMatchObject({ logoPath: null, failed: true })
  })

  it('never throws if the fetcher itself throws, and leaves the brand unchecked', async () => {
    const deps = quiet()
    const s = store()
    const fetchLogo = vi.fn(async () => Promise.reject(new Error('bug')))
    await expect(checkBrandLogo(BRAND, { store: s, fetchLogo, ...deps })).resolves.toMatchObject({ failed: true })
    expect(s.markChecked).not.toHaveBeenCalled()
    expect(deps.report).toHaveBeenCalledTimes(1)
  })

  it('never throws even if recording the check fails', async () => {
    const deps = quiet()
    const s = store({ markChecked: vi.fn(async () => Promise.reject(new Error('db down'))) })
    await expect(checkBrandLogo(BRAND, { store: s, fetchLogo: found, ...deps })).resolves.toMatchObject({
      failed: true,
    })
    expect(deps.report).toHaveBeenCalledTimes(1)
    expect(deps.flush).toHaveBeenCalledTimes(1)
  })
})
