import { useSyncExternalStore } from 'react'

/** A Google ID token and when it stops working. Google issues them for one hour. */
export interface Session {
  token: string
  expiresAt: number
}

// Session storage survives a reload, and is cleared when the tab closes.
const STORAGE_KEY = 'volleyball.session'

const listeners = new Set<() => void>()
let current: Session | null = read()

function read(): Session | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null
    return saved && saved.expiresAt > Date.now() ? saved : null
  } catch {
    return null
  }
}

function set(session: Session | null) {
  current = session
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked. The session lasts until the page reloads.
  }
  listeners.forEach((listener) => listener())
}

export function startSession(token: string) {
  set({ token, expiresAt: expiryOf(token) })
}

export function endSession() {
  if (current) set(null)
}

/** The current session, or null when signed out or expired. */
export function getSession(): Session | null {
  return current && current.expiresAt > Date.now() ? current : null
}

export function useSession(): Session | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}

/** Reads the expiry only. The API is what verifies the token. */
function expiryOf(token: string): number {
  const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  return (JSON.parse(atob(payload)) as { exp: number }).exp * 1000
}
