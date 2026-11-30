-- Brand logos. Discovery fetches each brand's own homepage icon once (with
-- SSRF guards, magic-byte checks, a 200KB cap, no SVG) and copies it into our
-- own Storage bucket, so athletes' browsers load logos from Supabase and never
-- contact brand sites, and the CSP gains only the Supabase origin.
--
-- Who can see it: shared read-only, like the rest of `brands` — public web
-- facts, no athlete data. `logo_path` is the object's path in the
-- `brand-logos` bucket (`<brand id>.<ext>`), null if none was found;
-- `logo_checked_at` is when discovery last looked, found or not, so it never
-- refetches. Readable by authenticated via the table-level select grant on
-- brands (0004); written only by the service role (no update grant).
alter table public.brands
  add column logo_path text,
  add column logo_checked_at timestamptz;

-- The bucket is public-read: a logo is a brand's own public icon, and a public
-- URL lets <img> load it with no signed URLs or session. Writes are service
-- role only: storage.objects has RLS on and this adds no insert/update/delete
-- policies for anon or authenticated, so an athlete's JWT cannot upload,
-- overwrite or delete a logo. The bucket itself refuses anything over 200KB
-- and any type but raster images (SVG can carry script, so it is excluded).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brand-logos',
  'brand-logos',
  true,
  204800,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/x-icon', 'image/vnd.microsoft.icon']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
