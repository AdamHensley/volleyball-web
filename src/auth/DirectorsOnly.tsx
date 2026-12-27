import { Fragment, type ReactNode } from 'react'
import { useAccount } from './useAccount'

/** Shows a director's own data. Hidden from everyone else, whom the API would refuse. */
export function DirectorsOnly({ children }: { children: ReactNode }) {
  const { account } = useAccount()
  if (typeof account === 'string' || !account.director) return null
  // The key drops one director's data when another signs in.
  return <Fragment key={account.id}>{children}</Fragment>
}
