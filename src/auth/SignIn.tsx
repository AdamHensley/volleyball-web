import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { loadGoogle } from './google'
import { endSession, useSession, type Session } from './session'

type Organizer = components['schemas']['Organizer']

/** How long before a session ends to ask Google for a new one. */
const RENEW_BEFORE_MS = 5 * 60 * 1000

/** Google sign-in for organizers. Shows nothing until the environment has a client ID. */
export function SignIn({ clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID }: { clientId?: string }) {
  const session = useSession()
  if (!clientId) return null
  return session ? (
    <SignedIn clientId={clientId} session={session} />
  ) : (
    <SignInButton clientId={clientId} />
  )
}

function SignInButton({ clientId }: { clientId: string }) {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadGoogle(clientId)
      .then((google) => {
        if (cancelled || !container.current) return
        google.renderButton(container.current, { theme: 'outline', size: 'large', text: 'signin_with' })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [clientId])

  return (
    <div className="sign-in">
      <div ref={container} className="sign-in__button" />
      <p className="sign-in__hint">
        {failed
          ? 'Google sign-in could not load. Check your connection or ad blocker, then reload.'
          : 'Organizers sign in to run events. Players don’t need an account.'}
      </p>
    </div>
  )
}

function SignedIn({ clientId, session }: { clientId: string; session: Session }) {
  const [organizer, setOrganizer] = useState<Organizer | null>(null)
  const [failed, setFailed] = useState(false)

  // Confirms that the API accepts the token. If it doesn't, the API client ends the session.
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
  }, [session.token])

  useEffect(() => {
    const remaining = session.expiresAt - Date.now()
    const renew = setTimeout(() => {
      // If this fails, the session ends on time and the sign-in button comes back.
      loadGoogle(clientId).then((google) => google.prompt(), () => {})
    }, remaining - RENEW_BEFORE_MS)
    const end = setTimeout(endSession, remaining)
    return () => {
      clearTimeout(renew)
      clearTimeout(end)
    }
  }, [clientId, session.expiresAt])

  function signOut() {
    // Otherwise the next prompt would sign them straight back in.
    window.google?.accounts.id.disableAutoSelect()
    endSession()
  }

  return (
    <div className="sign-in">
      <p className="sign-in__name">
        {organizer
          ? `Signed in as ${organizer.name}`
          : failed
            ? 'Signed in, but the API could not be reached'
            : 'Signing in…'}
      </p>
      <button type="button" onClick={signOut}>
        Sign out
      </button>
    </div>
  )
}
