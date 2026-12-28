import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { mayLeave } from './unsavedChanges'
import { NavigationContext, type Visit } from './useNavigation'

/** Plain HTML pages, which aren't part of the app. */
const OTHER_PAGES = ['/privacy']

const visitNow = (id: number, scrollY = 0): Visit => {
  const { pathname, search } = window.location
  return { id, pathname, search, scrollY }
}

/** The address that a click goes to inside the app, or null when the browser should handle the click. */
function clickedAddress(event: MouseEvent): URL | null {
  if (event.defaultPrevented || event.button !== 0) return null
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const link = event.target instanceof Element ? event.target.closest('a') : null
  if (!link?.href || link.target || link.hasAttribute('download')) return null
  const url = new URL(link.href)
  if (url.origin !== window.location.origin || OTHER_PAGES.includes(url.pathname)) return null
  // A link to a part of this page only scrolls.
  const samePage = url.pathname === window.location.pathname && url.search === window.location.search
  return samePage && url.hash ? null : url
}

/**
 * Opens the app's own links without reloading it, so that people stay signed in between pages.
 * It listens to the whole document, so links are plain `<a href>`s.
 */
export function NavigationProvider({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(() => visitNow(1))
  const latest = useRef(visit)

  const navigate = useMemo(() => {
    const open = (scrollY?: number) => {
      latest.current = visitNow(latest.current.id + 1, scrollY)
      setVisit(latest.current)
    }
    return {
      to(href: string) {
        if (!mayLeave()) return
        const url = new URL(href, window.location.href)
        if (url.href === window.location.href) {
          window.history.replaceState(null, '', url)
        } else {
          // Kept with the page's place in the history, for coming back to it.
          window.history.replaceState({ scrollY: window.scrollY }, '')
          window.history.pushState(null, '', url)
        }
        open()
      },
      /** After the browser's back or forward button, which has changed the address already. */
      followBrowser({ state }: PopStateEvent) {
        const { pathname, search } = latest.current
        if (window.location.pathname === pathname && window.location.search === search) return
        if (mayLeave()) open((state as { scrollY?: number } | null)?.scrollY)
        else window.history.pushState(null, '', pathname + search)
      },
    }
  }, [])

  useEffect(() => {
    const follow = (event: MouseEvent) => {
      const url = clickedAddress(event)
      if (!url) return
      event.preventDefault()
      navigate.to(url.href)
    }
    document.addEventListener('click', follow)
    window.addEventListener('popstate', navigate.followBrowser)
    return () => {
      document.removeEventListener('click', follow)
      window.removeEventListener('popstate', navigate.followBrowser)
    }
  }, [navigate])

  const value = useMemo(() => ({ visit, navigate: navigate.to }), [visit, navigate])
  return <NavigationContext value={value}>{children}</NavigationContext>
}
