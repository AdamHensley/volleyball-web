import type { Auth } from 'firebase/auth'
import { Fragment, type ReactNode } from 'react'
import { auth } from './firebase'
import { useUser } from './useUser'

type Props = { children: ReactNode }

/** Shows an organizer's own data. Hidden until they sign in. */
export function SignedInOnly({ children }: Props) {
  return auth && <WhenSignedIn auth={auth}>{children}</WhenSignedIn>
}

function WhenSignedIn({ auth, children }: Props & { auth: Auth }) {
  const user = useUser(auth)
  // The key drops one organizer's data when another signs in.
  return user ? <Fragment key={user.uid}>{children}</Fragment> : null
}
