import { SignIn } from './auth/SignIn'
import { ApiStatus } from './components/ApiStatus'
import { Players } from './players/Players'

function App() {
  return (
    <main className="app">
      <h1>Volleyball</h1>
      <p className="tagline">
        Players, skill-balanced teams, tournaments and leagues for 2s and 4s.
      </p>
      <SignIn />
      <Players />
      <ApiStatus />
    </main>
  )
}

export default App
