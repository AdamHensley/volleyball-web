import { SignIn } from './auth/SignIn'
import { ApiStatus } from './components/ApiStatus'
import { Players } from './players/Players'

function App() {
  return (
    <main className="app">
      <h1>Sandbagger Sport</h1>
      <p className="tagline">
        Players, skill-balanced teams, tournaments and leagues for 2s and 4s.
      </p>
      <p>
        Sandbagger Sport helps organizers run beach volleyball events. Sign in to keep a private list of your
        players and their skill levels. Teams, brackets and live scores are on the way.
      </p>
      <SignIn />
      <Players />
      <ApiStatus />
      <footer className="footer">
        <a href="/privacy">Privacy policy</a>
      </footer>
    </main>
  )
}

export default App
