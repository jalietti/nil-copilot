import { reportError } from './observability/sentry'

// Database errors stay on the server: their text names tables, columns and
// policies. The athlete gets a friendly message; Sentry gets the real error.

export const SAVE_FAILED = 
  'That didn’t save. Stay on this page so you don’t lose it, give it a minute and try again.'

interface DbError {
  message: string
  code?: string
}

export function saveFailed(error: DbError | Error, action: string, message = SAVE_FAILED): string {
  const reported =
    error instanceof Error ? error : new Error(error.code ? `${error.code}: ${error.message}` : error.message)
  reportError(reported, { action })
  return message
}
