import { SignIn } from './auth/SignIn'
import { ApiStatus } from './components/ApiStatus'
import { Events } from './events/Events'
import { codeInAddress } from './join/joinCode'
import { JoinedEvent } from './join/JoinedEvent'
import { JoinForm } from './join/JoinForm'
import { Players } from './players/Players'
import { Teams } from './teams/Teams'
import { eventIdInAddress } from './teams/teamsPath'

function App() {
  const code = codeInAddress()
  if (code !== null) return <Join code={code} />
  const eventId = eventIdInAddress()
  if (eventId !== null) return <EventTeams eventId={eventId} />
  return <Home />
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
    <main className="app">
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
        Sandbagger Sport helps organizers run beach volleyball events. Sign in to create
        events, keep a private list of your players and their skill levels, and put them on teams. Brackets and
        live scores are on the way.
      </p>
      <JoinForm />
      <SignIn />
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
