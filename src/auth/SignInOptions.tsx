import { GoogleAuthProvider, OAuthProvider, signInWithPopup, type Auth } from 'firebase/auth'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { finishLink, openedFromLink, rememberedEmail, sendLink } from './emailLink'
import { AppleLogo, GoogleLogo } from './logos'
import { signInError } from './messages'

export function SignInOptions({ auth }: { auth: Auth }) {
  const [finishing, setFinishing] = useState(() => openedFromLink(auth))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const started = useRef(false)

  async function attempt(signIn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await signIn()
    } catch (e) {
      setError(signInError(e))
    } finally {
      setBusy(false)
      setFinishing(openedFromLink(auth))
    }
  }

  // Opened from the email on the device that asked for it: nothing to type. The ref stops React's
  // development double run from using the link twice.
  useEffect(() => {
    const email = rememberedEmail()
    if (!finishing || !email || started.current) return
    started.current = true
    void attempt(() => finishLink(auth, email))
  })

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get('email')).trim()
    void attempt(async () => {
      if (finishing) return finishLink(auth, email)
      await sendLink(auth, email)
      setSentTo(email)
    })
  }

  if (sentTo) {
    return (
      <div className="sign-in">
        <p role="status">We sent a sign-in link to {sentTo}. If you don’t see it, check your spam folder.</p>
        <button type="button" className="button" onClick={() => setSentTo(null)}>
          Back
        </button>
      </div>
    )
  }

  if (finishing && busy) {
    return (
      <div className="sign-in">
        <p role="status">Signing in…</p>
      </div>
    )
  }

  return (
    <div className="sign-in">
      {!finishing && (
        <>
          <p className="sign-in__hint">Sign in to create a player profile, or to run events once you’re approved as a director. You don’t need an account to see an event.</p>
          <button
            type="button"
            className="button button--google"
            disabled={busy}
            onClick={() => attempt(() => signInWithPopup(auth, new GoogleAuthProvider()))}
          >
            <GoogleLogo /> Continue with Google
          </button>
          {import.meta.env.VITE_APPLE_SIGN_IN === 'true' && (
            <button
              type="button"
              className="button button--apple"
              disabled={busy}
              onClick={() => attempt(() => signInWithPopup(auth, new OAuthProvider('apple.com')))}
            >
              <AppleLogo /> Continue with Apple
            </button>
          )}
          <p className="sign-in__or">or</p>
        </>
      )}
      <form onSubmit={submitEmail}>
        <label htmlFor="sign-in-email">
          {finishing ? 'Confirm the email address you used' : 'Email address'}
        </label>
        <input id="sign-in-email" name="email" type="email" autoComplete="email" required />
        <button type="submit" className="button" disabled={busy}>
          {finishing ? 'Sign in' : 'Email me a sign-in link'}
        </button>
      </form>
      {error && (
        <p className="sign-in__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
