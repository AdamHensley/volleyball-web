import type { ReactNode } from 'react'
import { ACCOUNT_PATH } from '../account/accountPath'
import { auth } from '../auth/firebase'
import { useAccount, type AccountState } from '../auth/useAccount'

export type NavLink = { label: string; href: string }

type Props = { company?: string; links?: NavLink[]; action?: ReactNode }

function accountLabel(account: AccountState) {
  if (account === 'signed-out') return 'Sign in'
  // Someone who signed in with an emailed link has their address as their name, which is too long and too private here.
  return typeof account === 'string' || account.name === account.email ? 'Your account' : account.name
}

/** The bar at the top of every page: whose page it is, where to go from it, and the signed-in person. */
export function NavBar({ company, links = [], action }: Props) {
  const { account } = useAccount()
  const { pathname } = window.location
  const all = pathname === '/' ? links : [{ label: 'Home', href: '/' }, ...links]
  return (
    <header className="nav-bar">
      <a className="nav-bar__brand" href="/">
        {company ?? 'Sandbagger Sport'}
      </a>
      {(all.length > 0 || action) && (
        <div className="nav-bar__page">
          {all.length > 0 && (
            <nav className="nav-bar__links" aria-label="Main">
              {all.map(({ label, href }) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            </nav>
          )}
          {action}
        </div>
      )}
      {auth && account !== 'checking' && (
        <a
          className="nav-bar__account"
          href={ACCOUNT_PATH}
          aria-current={pathname === ACCOUNT_PATH ? 'page' : undefined}
        >
          {accountLabel(account)}
        </a>
      )}
    </header>
  )
}
