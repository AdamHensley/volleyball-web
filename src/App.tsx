import { AccountSettings } from './account/AccountSettings'
import { ACCOUNT_PATH } from './account/accountPath'
import { AccountProvider } from './auth/AccountProvider'
import { DirectorsOnly } from './auth/DirectorsOnly'
import { SignIn } from './auth/SignIn'
import { useAccount } from './auth/useAccount'
import { ApiStatus } from './components/ApiStatus'
import type { NavLink } from './components/NavBar'
import { Page } from './components/Page'
import { Directors } from './directors/Directors'
import { DIRECTORS_PATH } from './directors/directorsPath'
import { Events } from './events/Events'
import { codeInAddress } from './join/joinCode'
import { JoinedEvent } from './join/JoinedEvent'
import { JoinForm } from './join/JoinForm'
import { Players } from './players/Players'
import { PLAYERS_PATH } from './players/playersPath'
import { MyEvents } from './profile/MyEvents'
import { Teams } from './teams/Teams'
import { eventIdInAddress } from './teams/teamsPath'

function App() {
  return (
    <AccountProvider>
      <CurrentPage />
    </AccountProvider>
  )
}

function CurrentPage() {
  const code = codeInAddress()
  if (code !== null) return <JoinedEvent code={code} />
  const eventId = eventIdInAddress()
  if (eventId !== null) return <Teams eventId={eventId} />
  if (window.location.pathname === PLAYERS_PATH) return <YourPlayers />
  if (window.location.pathname === DIRECTORS_PATH) return <ApproveDirectors />
  if (window.location.pathname === ACCOUNT_PATH) return <YourAccount />
  return <Home />
}

/** The signed-in person, or null while there isn't one. */
function useKnownAccount() {
  const { account } = useAccount()
  return typeof account === 'string' ? null : account
}

function ApproveDirectors() {
  const account = useKnownAccount()
  return (
    <Page company={account?.companyName}>
      <h1>Approve directors</h1>
      {account ? <Directors /> : <SignIn />}
    </Page>
  )
}

function YourPlayers() {
  const account = useKnownAccount()
  return (
    <Page company={account?.companyName}>
      <h1>Players</h1>
      <DirectorsOnly otherwise={<SignIn />}>
        <Players />
      </DirectorsOnly>
    </Page>
  )
}

function YourAccount() {
  const account = useKnownAccount()
  return (
    <Page company={account?.companyName}>
      <h1>Your account</h1>
      <AccountSettings />
    </Page>
  )
}

function Home() {
  const account = useKnownAccount()
  const links: NavLink[] = []
  if (account?.director) links.push({ label: 'Your events', href: '#events' }, { label: 'Your players', href: PLAYERS_PATH })
  if (account?.admin) links.push({ label: 'Approve directors', href: DIRECTORS_PATH })
  return (
    <Page company={account?.companyName} links={links}>
      <h1>Sandbagger Sport</h1>
      <p className="tagline">
        Players, skill-balanced teams, tournaments and leagues for 2s and 4s.
      </p>
      <p>
        Sandbagger Sport helps tournament and league directors run beach volleyball events. Directors create
        events, keep a private list of their players and skill levels, put them on teams and publish the bracket.
        Live scores are on the way.
      </p>
      <p>
        To see an event, all you need is its code. To play, sign in and create a player profile in{' '}
        <a href={ACCOUNT_PATH}>your account</a>, so that directors can add you to their teams. To run events, sign in and
        ask to be a director. We approve each one.
      </p>
      <JoinForm />
      {/* Directors have nothing to ask for here, and sign out on their account page. */}
      {!account?.director && <SignIn />}
      <Events />
      <MyEvents />
      <ApiStatus />
    </Page>
  )
}

export default App
