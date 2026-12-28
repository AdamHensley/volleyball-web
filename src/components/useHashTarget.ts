import { useEffect } from 'react'

/** Scrolls to the part of the page that the address names, which isn't there yet when the browser looks for it. */
export function useHashTarget(ready: boolean) {
  useEffect(() => {
    if (ready && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [ready])
}
