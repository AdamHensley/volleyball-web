import { signOut, type Auth } from 'firebase/auth'
import { DirectorRequest } from '../directors/DirectorRequest'
import { DIRECTORS_PATH } from '../directors/directorsPath'
import { usePageAddress } from '../navigation/useNavigation'
import { auth } from './firebase'
import { SignInOptions } from './SignInOptions'
import { useAccount, type Account as SignedIn } from './useAccount'

/** Sign-in, and what the signed-in person may do. Shows nothing until the environment has Firebase settings. */
export function SignIn() {
  return auth && <Account auth={auth} />
}

function statusOf(account: SignedIn | 'failed') {
  if (typeof account !== 'string') return `Signed in as ${account.name}`
  return 'Signed in, but the API didn’t confirm it. Reload to try again.'
}

function Account({ auth }: { auth: Auth }) {
  const { account } = useAccount()
  const { pathname } = usePageAddress()

  // The spinner is over the page.
  if (account === 'checking' || account === 'loading') return null
  if (account === 'signed-out') return <SignInOptions auth={auth} />
  const known = typeof account === 'string' ? null : account
  return (
    <div className="sign-in">
      <p role="status">{statusOf(account)}</p>
      {known && !known.director && <DirectorRequest account={known} />}
      {known?.admin && pathname !== DIRECTORS_PATH && (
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
