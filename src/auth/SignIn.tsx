import { signOut, type Auth } from 'firebase/auth'
import { DirectorRequest } from '../directors/DirectorRequest'
import { DIRECTORS_PATH } from '../directors/directorsPath'
import { auth } from './firebase'
import { SignInOptions } from './SignInOptions'
import { useAccount, type AccountState } from './useAccount'

/** Sign-in, and what the signed-in person may do. Shows nothing until the environment has Firebase settings. */
export function SignIn() {
  return auth && <Account auth={auth} />
}

function statusOf(account: AccountState) {
  if (typeof account !== 'string') return `Signed in as ${account.name}`
  if (account === 'failed') return 'Signed in, but the API didn’t confirm it. Reload to try again.'
  return 'Signing in…'
}

function Account({ auth }: { auth: Auth }) {
  const { account } = useAccount()

  if (account === 'checking') return null
  if (account === 'signed-out') return <SignInOptions auth={auth} />
  const known = typeof account === 'string' ? null : account
  return (
    <div className="sign-in">
      <p role="status">{statusOf(account)}</p>
      {known && !known.director && <DirectorRequest account={known} />}
      {known?.admin && window.location.pathname !== DIRECTORS_PATH && (
        <a className="button" href={DIRECTORS_PATH}>
          Approve directors
        </a>
      )}
      <button type="button" className="button" onClick={() => signOut(auth)}>
        Sign out
      </button>
    </div>
  )
}
