import { describe, expect, it } from 'vitest'
import { brandLogoUrl } from '@/lib/brand-logo-url'

describe('brandLogoUrl', () => {
  it('builds the public Storage URL for a stored logo', () => {
    expect(brandLogoUrl('ridgeline.com.png', 'https://proj.supabase.co')).toBe(
      'https://proj.supabase.co/storage/v1/object/public/brand-logos/ridgeline.com.png',
    )
  })

  it('ignores any path on the project URL', () => {
    expect(brandLogoUrl('b1.ico', 'http://127.0.0.1:54321/rest/v1')).toBe(
      'http://127.0.0.1:54321/storage/v1/object/public/brand-logos/b1.ico',
    )
  })

  it('refuses paths discovery never writes', () => {
    for (const path of ['../x.png', 'a/b.png', 'a b.png', '.hidden.png', 'logo.svg', 'x..png', 'x']) {
      expect(brandLogoUrl(path, 'https://proj.supabase.co')).toBeNull()
    }
  })

  it('is null without a path or a usable project URL (initials fallback)', () => {
    expect(brandLogoUrl(null, 'https://proj.supabase.co')).toBeNull()
    expect(brandLogoUrl('x.png', undefined)).toBeNull()
    expect(brandLogoUrl('x.png', 'not a url')).toBeNull()
  })
})
