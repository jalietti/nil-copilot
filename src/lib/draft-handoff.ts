// Remembers, on this device only, which drafts the athlete has opened in their
// own email (or copied). The app can't see whether they pressed send, so once
// they come back the page asks. Kept in localStorage because phones often drop
// the page while the mail app is open. It holds draft ids, never any text.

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

export function isHandedOff(draftId: string): boolean {
  if (thisVisit.has(draftId)) return true
  try {
    return localStorage.getItem(PREFIX + draftId) !== null
  } catch {
    return false
  }
}

export function markHandedOff(draftId: string): void {
  thisVisit.add(draftId)
  try {
    localStorage.setItem(PREFIX + draftId, '1')
  } catch {
    // Storage is blocked or full; thisVisit has it.
  }
  notify()
}

export function clearHandedOff(draftId: string): void {
  thisVisit.delete(draftId)
  try {
    localStorage.removeItem(PREFIX + draftId)
  } catch {
    // Storage is blocked, so nothing was stored.
  }
  notify()
}
