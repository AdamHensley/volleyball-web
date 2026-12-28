import { auth } from '../auth/firebase'
import { SignIn } from '../auth/SignIn'
import { useAccount } from '../auth/useAccount'
import { Company } from '../company/Company'
import { MyProfile } from '../profile/MyProfile'

/** Everything a signed-in person can change about themselves, or a sign-in for everyone else. */
export function AccountSettings() {
  const { account } = useAccount()
  if (!auth) return <p role="alert">Signing in isn’t set up here.</p>
  if (typeof account === 'string') return <SignIn />
  return (
    <>
      <MyProfile />
      <Company />
      <section className="settings" aria-labelledby="sign-in-heading">
        <h2 id="sign-in-heading">Sign-in and access</h2>
        {/* Someone who signed in with an emailed link has their address as their name. */}
        {account.email !== account.name && <p>{account.email}</p>}
        {account.director && <p>You’re a director, so you can run events.</p>}
        <SignIn />
        <p className="settings__hint">
          To delete your account, follow <a href="/privacy">the privacy policy</a>.
        </p>
      </section>
    </>
  )
}
