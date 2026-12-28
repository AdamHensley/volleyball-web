import type { Auth } from 'firebase/auth'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { useVisitId } from '../navigation/useNavigation'
import { auth } from './firebase'
import { AccountContext, type Account, type AccountState } from './useAccount'
import { useUser } from './useUser'

type Props = { children: ReactNode }

/** Asks the API who is signed in and what they may do, for everything on the page. */
export function AccountProvider({ children }: Props) {
  return auth ? <SignedInAccount auth={auth}>{children}</SignedInAccount> : children
}

function SignedInAccount({ auth, children }: Props & { auth: Auth }) {
  const user = useUser(auth)
  const uid = user?.uid
  const visitId = useVisitId()
  const [answer, setAnswer] = useState<{ uid: string; account: Account | 'failed' } | null>(null)

  // The latest thing that decides the account, so that an older answer can't undo it.
  const latest = useRef(0)

  // Signing in again asks again, even as the same person.
  useEffect(() => () => setAnswer(null), [uid])

  // Asks again with every page, because an admin may have approved them since. What is known stays until the answer.
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    const request = ++latest.current
    const show = (account: Account | 'failed', keepKnown = false) => {
      if (cancelled || request !== latest.current) return
      setAnswer((known) => (keepKnown && known?.uid === uid ? known : { uid, account }))
    }
    api.GET('/api/v1/me').then(
      ({ data, response }) => show(data ?? 'failed', !data && response.status !== 401),
      () => show('failed', true),
    )
    return () => {
      cancelled = true
    }
  }, [uid, visitId])

  let account: AccountState = 'loading'
  if (user === undefined) account = 'checking'
  else if (user === null) account = 'signed-out'
  else if (answer?.uid === uid) account = answer!.account

  const setAccount = useCallback(
    (next: Account) => {
      if (!uid) return
      latest.current++
      setAnswer({ uid, account: next })
    },
    [uid],
  )
  const value = useMemo(() => ({ account, setAccount }), [account, setAccount])
  return <AccountContext value={value}>{children}</AccountContext>
}
