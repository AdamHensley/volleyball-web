import type { ReactNode } from 'react'
import { NavBar, type NavLink } from './NavBar'

type Props = {
  /** Room for teams and brackets side by side. */
  wide?: boolean
  /** The company or club that the page belongs to, if it has one. */
  company?: string
  /** The page's own links in the bar. */
  links?: NavLink[]
  /** A control in the bar, such as a switch. */
  action?: ReactNode
  children: ReactNode
}

/** What every page has in common: the bar at the top and the footer. */
export function Page({ wide, company, links, action, children }: Props) {
  return (
    <>
      <NavBar company={company} links={links} action={action} />
      <main className={wide ? 'app app--wide' : 'app'}>
        {children}
        <footer className="footer">
          <a href="/privacy">Privacy policy</a>
        </footer>
      </main>
    </>
  )
}
