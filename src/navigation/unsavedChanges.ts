import { useEffect } from 'react'

let unsaved = 0

/** Asks before leaving the page, while something on it isn't saved. */
export function useUnsavedChanges(active: boolean) {
  useEffect(() => {
    if (!active) return
    // For closing or reloading the tab. Going to another page of the app calls mayLeave instead.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    unsaved++
    return () => {
      window.removeEventListener('beforeunload', warn)
      unsaved--
    }
  }, [active])
}

export const mayLeave = () =>
  unsaved === 0 || window.confirm('Your last changes aren’t saved yet. Leave this page anyway?')
