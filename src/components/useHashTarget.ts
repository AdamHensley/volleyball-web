import { useEffect } from 'react'
import { usePageShown } from '../navigation/useNavigation'

/** Scrolls to the part of the page that the address names, which isn't there yet when the browser looks for it. */
export function useHashTarget(ready: boolean) {
  const shown = usePageShown()
  useEffect(() => {
    if (ready && shown && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [ready, shown])
}
