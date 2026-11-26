export type ActionResult = { error?: string } | void

// Runs a server action inside the thread's transition and surfaces its error.
export type RunAction = (action: () => Promise<ActionResult>) => void
