import { createContext, useContext, useEffect } from 'react'

/** One opening of a page. Opening the same address again is another visit, which loads its data again. */
export type Visit = {
  id: number
  pathname: string
  search: string
  /** How far down the page to start, when going back to it. */
  scrollY: number
}

type Navigation = { visit: Visit; navigate: (href: string) => void }

/** The latest page that was asked for. It may still be loading, behind the one before it. */
export const NavigationContext = createContext<Navigation | null>(null)

/** Goes to another page of the app without reloading it. */
export const useNavigate = () => useContext(NavigationContext)?.navigate ?? ((href: string) => window.location.assign(href))

/** Changes with every page that is opened. */
export const useVisitId = () => useContext(NavigationContext)?.visit.id ?? 0

type CurrentPage = {
  visit: Visit
  /** False while the page loads behind the one before it. */
  shown: boolean
  /** Counts something as loading, until the returned function is called. */
  startLoading: () => () => void
}

export const PageContext = createContext<CurrentPage | null>(null)

/** The address of the page that a component is on, which isn't the browser's while the next page loads. */
export const usePageAddress = (): { pathname: string; search: string } => useContext(PageContext)?.visit ?? window.location

export const usePageShown = () => useContext(PageContext)?.shown ?? true

/** Keeps the spinner over the page, and the page before it in place, while something loads. */
export function useLoading(loading: boolean) {
  const startLoading = useContext(PageContext)?.startLoading
  useEffect(() => (loading ? startLoading?.() : undefined), [loading, startLoading])
}
