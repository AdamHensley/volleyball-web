import { AccountProvider } from './auth/AccountProvider'
import { SignIn } from './auth/SignIn'
import { Company } from './company/Company'
import { ApiStatus } from './components/ApiStatus'
import { Directors } from './directors/Directors'
import { DIRECTORS_PATH } from './directors/directorsPath'
import { Events } from './events/Events'
import { codeInAddress } from './join/joinCode'
import { JoinedEvent } from './join/JoinedEvent'
import { JoinForm } from './join/JoinForm'
import { Players } from './players/Players'
import { MyProfile } from './profile/MyProfile'
import { Teams } from './teams/Teams'
import { eventIdInAddress } from './teams/teamsPath'

function App() {
  const code = codeInAddress()
  // Needs no account, so it doesn't look for one.
  if (code !== null) return <Join code={code} />
  return (
    <AccountProvider>
      <AccountPage />
    </AccountProvider>
  )
}

function AccountPage() {
  const eventId = eventIdInAddress()
  if (eventId !== null) return <EventTeams eventId={eventId} />
  if (window.location.pathname === DIRECTORS_PATH) return <ApproveDirectors />
  return <Home />
}

function ApproveDirectors() {
  return (
    <main className="app">
      <h1>Sandbagger Sport</h1>
      <p>
        <a href="/">Back to your events</a>
      </p>
      <Directors />
      <SignIn />
      <footer className="footer">
        <a href="/">Home</a> · <a href="/privacy">Privacy policy</a>
      </footer>
    </main>
  )
}

function EventTeams({ eventId }: { eventId: string }) {
  return (
    <main className="app app--wide">
      <h1>Sandbagger Sport</h1>
      <p>
        <a href="/">Back to your events</a>
      </p>
      <Teams eventId={eventId} />
      <SignIn />
      <footer className="footer">
        <a href="/">Home</a> · <a href="/privacy">Privacy policy</a>
      </footer>
    </main>
  )
}

function Join({ code }: { code: string }) {
  return (
    <main className="app app--wide">
      <h1>Sandbagger Sport</h1>
      <JoinedEvent code={code} />
      <footer className="footer">
        <a href="/">Home</a> · <a href="/privacy">Privacy policy</a>
      </footer>
    </main>
  )
}

function Home() {
  return (
    <main className="app">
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
        To see an event, all you need is its code. To play, sign in and create a player profile, so that directors can
        add you to their teams. To run events, sign in and ask to be a director. We approve each one.
      </p>
      <JoinForm />
      <SignIn />
      <MyProfile />
      <Company />
      <Events />
      <Players />
      <ApiStatus />
      <footer className="footer">
        <a href="/privacy">Privacy policy</a>
      </footer>
    </main>
  )
}

export default App
