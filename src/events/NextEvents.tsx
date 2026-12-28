import { useCallback, useEffect, useState } from 'react'
import { ACCOUNT_PATH } from '../account/accountPath'
import { api } from '../api/client'
import { useAccount } from '../auth/useAccount'
import { joinLink } from '../join/joinCode'
import { useLoading } from '../navigation/useNavigation'
import { teamsPath } from '../teams/teamsPath'
import { Countdown } from './Countdown'
import { describe, type Competition } from './describe'
import { EVENTS_PATH, PAST_EVENTS_PATH } from './eventsPath'
import { isLeague, nextOf, upcoming } from './schedule'

type Event = Competition & { /** Whether the signed-in person is its director. */ runs: boolean }

/** The events that someone runs and the ones they play in, each once. */
async function fetchEvents(director: boolean): Promise<Event[] | 'failed'> {
  try {
    const [run, played] = await Promise.all([
      director ? api.GET('/api/v1/competitions') : { data: [] },
      api.GET('/api/v1/me/competitions'),
    ])
    if (!run.data || !played.data) return 'failed'
    const ids = new Set(run.data.map(({ id }) => id))
    return [
      ...run.data.map((event) => ({ ...event, runs: true })),
      ...played.data.filter(({ id }) => !ids.has(id)).map((event) => ({ ...event, runs: false })),
    ]
  } catch {
    return 'failed'
  }
}

/** What a signed-in person sees first: their next tournament and their leagues. */
export function NextEvents() {
  const { account } = useAccount()
  // The key drops one person's events when another signs in.
  return typeof account === 'string' ? null : <OwnNextEvents key={account.id} director={account.director} />
}

/** The current time, updated every second. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

function OwnNextEvents({ director }: { director: boolean }) {
  const [events, setEvents] = useState<Event[] | 'loading' | 'failed'>('loading')
  const load = useCallback(() => void fetchEvents(director).then(setEvents), [director])
  useEffect(load, [load])
  useLoading(events === 'loading')

  if (events === 'loading') return null
  if (events === 'failed') {
    return (
      <div className="next-events">
        <p role="alert">Could not load your events.</p>
        <button type="button" className="button" onClick={load}>
          Try again
        </button>
      </div>
    )
  }
  return <Sections events={events} director={director} />
}

function Sections({ events, director }: { events: Event[]; director: boolean }) {
  const now = useNow()
  const next = nextOf(events.filter((event) => !isLeague(event)), now)
  const leagues = upcoming(events.filter(isLeague), now)
  return (
    <div className="next-events">
      <section className="next-events__section" aria-labelledby="tournaments-heading">
        <h2 id="tournaments-heading">Next tournament</h2>
        {next ? <Highlight event={next} now={now} /> : <NoTournament director={director} />}
      </section>
      <section className="next-events__section" aria-labelledby="leagues-heading">
        <h2 id="leagues-heading">Current leagues</h2>
        {leagues.length === 0 && <p>No current leagues.</p>}
        {leagues.map((league) => (
          <Highlight key={league.id} event={league} now={now} />
        ))}
      </section>
      <div className="next-events__links">
        <a className="button" href={EVENTS_PATH}>
          All events
        </a>
        <a className="button" href={PAST_EVENTS_PATH}>
          Past events
        </a>
      </div>
    </div>
  )
}

function NoTournament({ director }: { director: boolean }) {
  if (director) {
    return (
      <p>
        Nothing coming up. Create a tournament on your <a href={EVENTS_PATH}>events page</a>.
      </p>
    )
  }
  return (
    <p>
      Nothing coming up. Tournaments show up here when a director puts you on a team. Directors find you by your player
      profile, which you can create and change in <a href={ACCOUNT_PATH}>your account</a>.
    </p>
  )
}

function Highlight({ event, now }: { event: Event; now: Date }) {
  const { id, name, companyName, joinCode, startsOn, startsAt, runs } = event
  const href = runs ? teamsPath(id) : joinCode && joinLink(joinCode)
  return (
    <>
      <h3 className="next-events__name">{name}</h3>
      <p className="next-events__details">{describe(event)}</p>
      {!runs && companyName && <p className="next-events__details">Hosted by {companyName}</p>}
      <Countdown startsOn={startsOn} startsAt={startsAt} now={now} />
      {runs && !startsAt && <p className="next-events__details">Edit the event to add a start time and count down to it.</p>}
      {href && (
        <a className="button" href={href} aria-label={`Open ${name}`}>
          Open event
        </a>
      )}
    </>
  )
}
