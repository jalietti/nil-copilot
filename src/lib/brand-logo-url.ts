// Public URL of a stored brand logo (bucket `brand-logos`, migration 0017).
// Safe to import from client components: no server-only dependencies.

export const BRAND_LOGO_BUCKET = 'brand-logos'

// The only shape discovery writes: one flat file name with an image extension.
// Anything else (a `..` segment, a slash) is refused rather than encoded.
const LOGO_PATH = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|jpg|gif|webp|ico)$/

// Null means "show the initials": no logo, an unexpected path, or a missing
// or malformed project URL (never a crash on a page that renders BrandMark).
export function brandLogoUrl(
  path: string | null | undefined,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  if (!path || !supabaseUrl || !LOGO_PATH.test(path) || path.includes('..')) return null
  let origin: string
  try {
    origin = new URL(supabaseUrl).origin
  } catch {
    return null
  }
  return `${origin}/storage/v1/object/public/${BRAND_LOGO_BUCKET}/${path}`
}
