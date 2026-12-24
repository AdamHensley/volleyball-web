import type { Auth } from 'firebase/auth'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { auth } from './firebase'
import { AccountContext, type Account, type AccountState } from './useAccount'
import { useUser } from './useUser'

type Props = { children: ReactNode }

/** Asks the API once who is signed in and what they may do, for everything on the page. */
export function AccountProvider({ children }: Props) {
  return auth ? <SignedInAccount auth={auth}>{children}</SignedInAccount> : children
}

function SignedInAccount({ auth, children }: Props & { auth: Auth }) {
  const user = useUser(auth)
  const uid = user?.uid
  const [answer, setAnswer] = useState<{ uid: string; account: Account | 'failed' } | null>(null)

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    const show = (account: Account | 'failed') => {
      if (!cancelled) setAnswer({ uid, account })
    }
    api.GET('/api/v1/me').then(
      ({ data }) => show(data ?? 'failed'),
      () => show('failed'),
    )
    return () => {
      cancelled = true
      // Signing in again asks again, even as the same person.
      setAnswer(null)
    }
  }, [uid])

  let account: AccountState = 'loading'
  if (user === undefined) account = 'checking'
  else if (user === null) account = 'signed-out'
  else if (answer?.uid === uid) account = answer!.account

  const setAccount = useCallback((next: Account) => uid && setAnswer({ uid, account: next }), [uid])
  const value = useMemo(() => ({ account, setAccount }), [account, setAccount])
  return <AccountContext value={value}>{children}</AccountContext>
}
