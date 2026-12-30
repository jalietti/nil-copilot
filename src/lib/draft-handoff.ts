// Remembers, on this device only, which drafts the athlete has opened in their
// own email (or copied). The app can't see whether they pressed send, so once
// they come back the page asks. Kept in localStorage because phones often drop
// the page while the mail app is open. It holds draft ids and version numbers
// (see draftVersionKey), never any text.

const PREFIX = 'draft-handed-off:'

// Covers browsers that block storage: the prompt still works for this visit.
const thisVisit = new Set<string>()
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

export function subscribeHandoff(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function isHandedOff(versionKey: string): boolean {
  if (thisVisit.has(versionKey)) return true
  try {
    return localStorage.getItem(PREFIX + versionKey) !== null
  } catch {
    return false
  }
}

export function markHandedOff(versionKey: string): void {
  thisVisit.add(versionKey)
  try {
    localStorage.setItem(PREFIX + versionKey, '1')
  } catch {
    // Storage is blocked or full; thisVisit has it.
  }
  notify()
}

export function clearHandedOff(versionKey: string): void {
  thisVisit.delete(versionKey)
  try {
    localStorage.removeItem(PREFIX + versionKey)
  } catch {
    // Storage is blocked, so nothing was stored.
  }
  notify()
}
