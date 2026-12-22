import { onAuthStateChanged, signOut, type Auth, type User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { auth } from './firebase'
import { SignInOptions } from './SignInOptions'

type Organizer = components['schemas']['Organizer']

/** Sign-in for organizers. Shows nothing until the environment has Firebase settings. */
export function SignIn() {
  return auth && <Account auth={auth} />
}

function Account({ auth }: { auth: Auth }) {
  // undefined until Firebase has checked whether this device is signed in.
  const [user, setUser] = useState<User | null | undefined>()

  useEffect(() => onAuthStateChanged(auth, setUser), [auth])

  if (user === undefined) return null
  return user ? <SignedIn key={user.uid} auth={auth} /> : <SignInOptions auth={auth} />
}

function SignedIn({ auth }: { auth: Auth }) {
  const [organizer, setOrganizer] = useState<Organizer | null>(null)
  const [failed, setFailed] = useState(false)

  // Asks the API who this is, which confirms that it accepts the token.
  useEffect(() => {
    let cancelled = false
    api
      .GET('/api/v1/me')
      .then(({ data }) => {
        if (cancelled) return
        setOrganizer(data ?? null)
        setFailed(!data)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="sign-in">
      <p role="status">
        {organizer
          ? `Signed in as ${organizer.name}`
          : failed
            ? 'Signed in, but the API didn’t confirm it. Reload to try again.'
            : 'Signing in…'}
      </p>
      <button type="button" className="button" onClick={() => signOut(auth)}>
        Sign out
      </button>
    </div>
  )
}
