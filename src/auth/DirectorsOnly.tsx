import { Fragment, type ReactNode } from 'react'
import { useAccount } from './useAccount'

type Props = {
  children: ReactNode
  /** What everyone else sees. Nothing, unless it's given. */
  otherwise?: ReactNode
}

/** Shows a director's own data. Hidden from everyone else, whom the API would refuse. */
export function DirectorsOnly({ children, otherwise = null }: Props) {
  const { account } = useAccount()
  if (typeof account === 'string' || !account.director) return otherwise
  // The key drops one director's data when another signs in.
  return <Fragment key={account.id}>{children}</Fragment>
}
