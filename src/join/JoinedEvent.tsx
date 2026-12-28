import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { BracketView } from '../bracket/BracketView'
import { Page } from '../components/Page'
import { useHashTarget } from '../components/useHashTarget'
import { describe, type Competition } from '../events/describe'
import { useLoading } from '../navigation/useNavigation'
import { JoinForm } from './JoinForm'

type ListedPlayer = components['schemas']['ListedPlayer']
type PublishedBracket = components['schemas']['PublishedBracket']
// The event still opens when only its players or bracket fail to load.
type Joined = { event: Competition; players: ListedPlayer[] | 'failed'; bracket: PublishedBracket | 'none' | 'failed' }
type State = Joined | 'loading' | 'not-found' | 'failed'

async function findEvent(code: string): Promise<State> {
  if (!code) return 'not-found'
  try {
    const [{ data: event, response }, players, bracket] = await Promise.all([
      api.GET('/api/v1/join/{code}', { params: { path: { code } } }),
      findPlayers(code),
      findBracket(code),
    ])
    if (event) return { event, players, bracket }
    return response.status === 404 ? 'not-found' : 'failed'
  } catch {
    return 'failed'
  }
}

async function findPlayers(code: string): Promise<Joined['players']> {
  try {
    const { data } = await api.GET('/api/v1/join/{code}/players', { params: { path: { code } } })
    return data ?? 'failed'
  } catch {
    return 'failed'
  }
}

/** The bracket and teams, or none until the organizer publishes them. */
async function findBracket(code: string): Promise<Joined['bracket']> {
  try {
    const { data, response } = await api.GET('/api/v1/join/{code}/bracket', { params: { path: { code } } })
    return data ?? (response.ok ? 'none' : 'failed')
  } catch {
    return 'failed'
  }
}

/** What players and spectators see when they open an event with its code. */
export function JoinedEvent({ code }: { code: string }) {
  const [state, setState] = useState<State>('loading')
  const load = useCallback(() => void findEvent(code).then(setState), [code])
  useEffect(load, [load])
  useLoading(state === 'loading')
  const joined = typeof state === 'object' ? state : null
  useHashTarget(joined !== null)

  return (
    <Page
      wide
      company={joined?.event.companyName}
      links={typeof joined?.bracket === 'object' ? [{ label: 'Bracket', href: '#bracket' }] : []}
    >
      <EventContent state={state} onRetry={load} />
    </Page>
  )
}

function EventContent({ state, onRetry }: { state: State; onRetry: () => void }) {
  if (state === 'loading') return null
  if (state === 'failed') {
    return (
      <div className="joined-event">
        <p role="alert">Could not open the event. Check your connection and try again.</p>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  }
  if (state === 'not-found') {
    return (
      <div className="joined-event">
        <p role="alert">
          No event has this code. Check it with the organizer. Codes stop working after the event.
        </p>
        <JoinForm />
      </div>
    )
  }
  const { event, players, bracket } = state
  const published = typeof bracket === 'object'
  return (
    <section className="joined-event">
      <h1>{event.name}</h1>
      {event.companyName && <p className="joined-event__company">Hosted by {event.companyName}</p>}
      <p>{describe(event)}</p>
      {bracket === 'failed' && (
        <>
          <p role="alert">Could not load the bracket.</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </>
      )}
      {published ? <BracketAndTeams {...bracket} /> : <Players players={players} onRetry={onRetry} />}
      <p className="joined-event__next">
        {published ? 'Live scores will show up here.' : 'The bracket, teams and live scores will show up here.'}
      </p>
    </section>
  )
}

function BracketAndTeams({ bracket, teams }: PublishedBracket) {
  return (
    <>
      <h3 id="bracket">Bracket</h3>
      <BracketView bracket={bracket} teams={teams.map(({ playerNames }) => playerNames)} />
      <h3>Teams ({teams.length})</h3>
      <ul className="joined-event__players">
        {teams.map(({ number, playerNames }) => (
          <li key={number}>
            <strong>Team {number}</strong>
            <span className="joined-event__team">{playerNames.join(', ') || 'No players yet'}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function Players({ players, onRetry }: { players: Joined['players']; onRetry: () => void }) {
  if (players === 'failed') {
    return (
      <>
        <p role="alert">Could not load the players.</p>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      </>
    )
  }
  if (players.length === 0) return <p>No players yet.</p>
  return (
    <>
      <h3>Players ({players.length})</h3>
      <ul className="joined-event__players">
        {/* Names can repeat, and the list is only ever replaced as a whole. */}
        {players.map(({ name }, index) => (
          <li key={index}>{name}</li>
        ))}
      </ul>
    </>
  )
}
