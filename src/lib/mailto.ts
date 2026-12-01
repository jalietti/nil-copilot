export interface MailtoDraft {
  to: string
  subject: string
  body: string
}

// Percent-encode each value. Not URLSearchParams — it encodes spaces as "+",
// which mail clients render literally.
function encodeParams(pairs: [string, string][]): string {
  return pairs
    .filter(([, value]) => value.length > 0)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&')
}

// RFC 6068: header values are percent-encoded, line breaks in body must be CRLF.
export function buildMailtoUrl({ to, subject, body }: MailtoDraft): string {
  const crlfBody = body.replace(/\r\n|\r|\n/g, '\r\n')
  const params = encodeParams([
    ['subject', subject],
    ['body', crlfBody],
  ])

  const encodedTo = encodeURIComponent(to.trim()).replace(/%40/g, '@')
  return params.length > 0 ? `mailto:${encodedTo}?${params}` : `mailto:${encodedTo}`
}

// Gmail's web compose window, prefilled. Most athletes use Gmail in a browser,
// where mailto opens a desktop mail app they never set up. The athlete still
// presses send in Gmail — the app sends nothing.
export function buildGmailComposeUrl({ to, subject, body }: MailtoDraft): string {
  const lfBody = body.replace(/\r\n|\r/g, '\n')
  const params = encodeParams([
    ['view', 'cm'],
    ['fs', '1'],
    ['to', to.trim()],
    ['su', subject],
    ['body', lfBody],
  ])
  return `https://mail.google.com/mail/?${params}`
}
