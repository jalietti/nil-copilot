// Where the auth callback may send someone after signing them in. Only
// same-site paths: "//evil.test" or "https://…" would turn the callback into
// an open redirect. Browsers drop tabs and line breaks from addresses, so
// "/<tab>/evil.test" is the same trick.
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || /[\\\x00-\x1f]/.test(next)) {
    return '/onboarding'
  }
  return next
}
