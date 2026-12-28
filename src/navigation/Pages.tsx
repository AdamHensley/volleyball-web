import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAccount } from '../auth/useAccount'
import { Spinner } from '../components/Spinner'
import { NavigationContext, PageContext, type Visit } from './useNavigation'

/**
 * Shows the page at the current address. The page before it stays, under a spinner, until the new one
 * has loaded. The new page is hidden until then.
 */
export function Pages({ children }: { children: ReactNode }) {
  const visit = useContext(NavigationContext)!.visit
  const [shown, setShown] = useState(visit)
  const visits = shown === visit ? [visit] : [shown, visit]
  return visits.map((each) => (
    <LoadingPage key={each.id} visit={each} shown={each === shown} leaving={each !== visit} onLoaded={setShown}>
      {children}
    </LoadingPage>
  ))
}

type Props = {
  visit: Visit
  shown: boolean
  /** Whether another page is loading behind this one. */
  leaving: boolean
  onLoaded: (visit: Visit) => void
  children: ReactNode
}

function LoadingPage({ visit, shown, leaving, onLoaded, children }: Props) {
  const { account } = useAccount()
  const signingIn = account === 'checking' || account === 'loading'
  const element = useRef<HTMLDivElement>(null)
  // The count is also in a ref, because the effect below runs before the state from its children's effects is in.
  const count = useRef(0)
  const [loading, setLoading] = useState(0)

  const startLoading = useCallback(() => {
    setLoading(++count.current)
    return () => setLoading(--count.current)
  }, [])

  useEffect(() => {
    if (!shown && !leaving && !signingIn && count.current === 0) onLoaded(visit)
  }, [shown, leaving, signingIn, loading, onLoaded, visit])

  // Starts where a page load would: at the top, or where they were when they go back. Not for the first page,
  // which the browser handles.
  const wasShown = useRef(shown)
  useLayoutEffect(() => {
    if (!shown || wasShown.current) return
    wasShown.current = true
    window.scrollTo(0, visit.scrollY)
    // The link that had the focus is gone, so keyboards and screen readers continue from here.
    element.current?.focus({ preventScroll: true })
  }, [shown, visit])

  const page = useMemo(() => ({ visit, shown, startLoading }), [visit, shown, startLoading])
  return (
    <div ref={element} className="page" hidden={!shown} tabIndex={-1}>
      <PageContext value={page}>{children}</PageContext>
      {shown && (leaving || signingIn || loading > 0) && <Spinner />}
    </div>
  )
}
