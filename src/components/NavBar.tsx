import type { ReactNode } from 'react'
import { ACCOUNT_PATH } from '../account/accountPath'
import { auth } from '../auth/firebase'
import { useAccount, type AccountState } from '../auth/useAccount'
import { DIRECTORS_PATH } from '../directors/directorsPath'
import { EVENTS_PATH } from '../events/eventsPath'
import { usePageAddress } from '../navigation/useNavigation'
import { PLAYERS_PATH } from '../players/playersPath'

export type NavLink = { label: string; href: string }

type Props = { company?: string; links?: NavLink[]; action?: ReactNode }

function accountLabel(account: AccountState) {
  if (account === 'signed-out') return 'Sign in'
  // Someone who signed in with an emailed link has their address as their name, which is too long and too private here.
  return typeof account === 'string' || account.name === account.email ? 'Your account' : account.name
}

/** The pages this person can go to, the same on every page. */
function pagesFor(account: AccountState): NavLink[] {
  const pages = [{ label: 'Home', href: '/' }]
  if (typeof account === 'string') return pages
  pages.push({ label: 'Events', href: EVENTS_PATH })
  if (account.director) pages.push({ label: 'Players', href: PLAYERS_PATH })
  if (account.admin) pages.push({ label: 'Approve directors', href: DIRECTORS_PATH })
  return pages
}

/** Marks the link to this page, and the one to the page that this one is under, such as past events. */
function currentFor(href: string, pathname: string) {
  if (pathname === href) return 'page'
  return href !== '/' && pathname.startsWith(`${href}/`) ? 'true' : undefined
}

/** The bar at the top of every page: whose page it is, where to go from it, and the signed-in person. */
export function NavBar({ company, links = [], action }: Props) {
  const { account } = useAccount()
  const { pathname } = usePageAddress()
  const all = [...pagesFor(account), ...links]
  return (
    <header className="nav-bar">
      <a className="nav-bar__brand" href="/">
        {company ?? 'Sandbagger Sport'}
      </a>
      <div className="nav-bar__page">
        <nav className="nav-bar__links" aria-label="Main">
          {all.map(({ label, href }) => (
            <a key={href} href={href} aria-current={currentFor(href, pathname)}>
              {label}
            </a>
          ))}
        </nav>
        {action}
      </div>
      {auth && account !== 'checking' && (
        <a
          className="nav-bar__account"
          href={ACCOUNT_PATH}
          aria-current={currentFor(ACCOUNT_PATH, pathname)}
        >
          {accountLabel(account)}
        </a>
      )}
    </header>
  )
}
