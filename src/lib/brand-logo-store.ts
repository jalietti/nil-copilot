import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchBrandLogo, type BrandLogoResult } from './brand-logo'
import { BRAND_LOGO_BUCKET } from './brand-logo-url'
import { flushErrors, reportError } from './observability/sentry'
import type { Database } from './supabase/types'

// Discovery's logo step: fetch a brand's icon, copy it into the public
// brand-logos bucket, and record the result on `brands`. A logo is a nicety,
// so this never throws and discovery never fails over one. A brand is marked
// checked once its site has been looked at (found or not: a site with no
// usable icon is the brand's problem). A failure on our side (Storage down)
// is reported and leaves it unchecked, so the next discovery run retries.
// Objects are named by brand id: a UUID needs no sanitizing as a path.

// A year: a brand's logo path is written once and never rewritten in place
// with different bytes by anything but a later re-check.
const LOGO_CACHE_SECONDS = String(365 * 24 * 60 * 60)

export interface LogoStore {
  upload: (path: string, bytes: Uint8Array, contentType: string) => Promise<void>
  markChecked: (brandId: string, logoPath: string | null) => Promise<void>
}

// Must be given the service-role client: only it can write the bucket and brands.
export function supabaseLogoStore(supabase: SupabaseClient<Database>): LogoStore {
  return {
    async upload(path, bytes, contentType) {
      const { error } = await supabase.storage
        .from(BRAND_LOGO_BUCKET)
        .upload(path, bytes, { upsert: true, contentType, cacheControl: LOGO_CACHE_SECONDS })
      if (error) throw new Error(`logo upload failed: ${error.message}`)
    },
    async markChecked(brandId, logoPath) {
      const { error } = await supabase
        .from('brands')
        .update({ logo_path: logoPath, logo_checked_at: new Date().toISOString() })
        .eq('id', brandId)
      if (error) throw new Error(`logo bookkeeping failed: ${error.message}`)
    },
  }
}

export interface LogoCheckDeps {
  store: LogoStore
  fetchLogo?: (domain: string) => Promise<BrandLogoResult>
  report?: (error: unknown, tags: Record<string, string>) => void
  // Sends reported errors before the serverless step can freeze.
  flush?: () => Promise<void>
}

export interface LogoCheckOutcome {
  logoPath: string | null
  // Why candidate URLs were passed over; shown in the Inngest step output.
  skipped: string[]
  failed: boolean
}

const TAGS = { inngest_function: 'discover-brands', step: 'brand-logo' }

export async function checkBrandLogo(
  brand: { id: string; domain: string },
  { store, fetchLogo = fetchBrandLogo, report = reportError, flush = flushErrors }: LogoCheckDeps,
): Promise<LogoCheckOutcome> {
  const fail = async (error: unknown, skipped: string[]): Promise<LogoCheckOutcome> => {
    report(error, TAGS)
    await flush()
    return { logoPath: null, skipped, failed: true }
  }

  let result: BrandLogoResult
  try {
    result = await fetchLogo(brand.domain)
  } catch (error) {
    return fail(error, [])
  }

  let logoPath: string | null = null
  if (result.logo) {
    const path = `${brand.id}.${result.logo.ext}`
    try {
      await store.upload(path, result.logo.bytes, result.logo.contentType)
    } catch (error) {
      return fail(error, result.skipped)
    }
    logoPath = path
  }

  try {
    await store.markChecked(brand.id, logoPath)
  } catch (error) {
    return { ...(await fail(error, result.skipped)), logoPath }
  }
  return { logoPath, skipped: result.skipped, failed: false }
}
