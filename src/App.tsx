import { AccountSettings } from './account/AccountSettings'
import { ACCOUNT_PATH } from './account/accountPath'
import { AccountProvider } from './auth/AccountProvider'
import { DirectorsOnly } from './auth/DirectorsOnly'
import { SignIn } from './auth/SignIn'
import { useAccount } from './auth/useAccount'
import { ApiStatus } from './components/ApiStatus'
import { Page } from './components/Page'
import { Directors } from './directors/Directors'
import { DIRECTORS_PATH } from './directors/directorsPath'
import { Events, PastEvents } from './events/Events'
import { EVENTS_PATH, PAST_EVENTS_PATH } from './events/eventsPath'
import { NextEvents } from './events/NextEvents'
import { codeInAddress } from './join/joinCode'
import { JoinedEvent } from './join/JoinedEvent'
import { JoinForm } from './join/JoinForm'
import { NavigationProvider } from './navigation/NavigationProvider'
import { Pages } from './navigation/Pages'
import { usePageAddress } from './navigation/useNavigation'
import { Players } from './players/Players'
import { PLAYERS_PATH } from './players/playersPath'
import { MyEvents } from './profile/MyEvents'
import { Teams } from './teams/Teams'
import { eventIdInAddress } from './teams/teamsPath'

function App() {
  return (
    <NavigationProvider>
      <AccountProvider>
        <Pages>
          <CurrentPage />
        </Pages>
      </AccountProvider>
    </NavigationProvider>
  )
}

function CurrentPage() {
  const address = usePageAddress()
  const { pathname } = address
  const code = codeInAddress(address)
  if (code !== null) return <JoinedEvent code={code} />
  const eventId = eventIdInAddress(address)
  if (eventId !== null) return <Teams eventId={eventId} />
  if (pathname === EVENTS_PATH) return <YourEvents />
  if (pathname === PAST_EVENTS_PATH) return <YourEvents over />
  if (pathname === PLAYERS_PATH) return <YourPlayers />
  if (pathname === DIRECTORS_PATH) return <ApproveDirectors />
  if (pathname === ACCOUNT_PATH) return <YourAccount />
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

function YourEvents({ over = false }: { over?: boolean }) {
  const account = useKnownAccount()
  return (
    <Page company={account?.companyName}>
      <h1>{over ? 'Past events' : 'Events'}</h1>
      {account ? (
        <>
          <p className="events-switch">
            <a className="button" href={over ? EVENTS_PATH : PAST_EVENTS_PATH}>
              {over ? 'Upcoming events' : 'Past events'}
            </a>
          </p>
          {over ? <PastEvents /> : <Events />}
          <MyEvents over={over} />
        </>
      ) : (
        <SignIn />
      )}
    </Page>
  )
}

function Home() {
  const { account } = useAccount()
  const known = useKnownAccount()
  return (
    <Page company={known?.companyName}>
      <h1>Sandbagger Sport</h1>
      {(account === 'signed-out' || account === 'failed') && <Introduction />}
      <NextEvents />
      <JoinForm />
      {/* Directors have nothing to ask for here, and sign out on their account page. */}
      {!known?.director && <SignIn />}
      <ApiStatus />
    </Page>
  )
}

/** What the app is, for people who aren't signed in. Google's sign-in review needs it on the home page. */
function Introduction() {
  return (
    <>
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
    </>
  )
}

export default App
