import { useCallback, useEffect, useState } from 'react'
import { ACCOUNT_PATH } from '../account/accountPath'
import { api } from '../api/client'
import { useAccount } from '../auth/useAccount'
import { Paged } from '../components/Paged'
import { describe, type Competition } from '../events/describe'
import { isLeague, past, upcoming } from '../events/schedule'
import { joinLink } from '../join/joinCode'
import { useLoading } from '../navigation/useNavigation'

async function fetchEvents(): Promise<Competition[] | 'failed'> {
  const { data } = await api.GET('/api/v1/me/competitions').catch(() => ({ data: undefined }))
  return data ?? 'failed'
}

type Props = { /** Shows the ones that are over, instead of the others. */ over?: boolean }

/** The tournaments and leagues where a director put the signed-in player on a team. */
export function MyEvents({ over = false }: Props) {
  const { account } = useAccount()
  // The key drops one person's events when another signs in.
  return typeof account === 'string' ? null : <OwnEvents key={account.id} over={over} director={account.director} />
}

function OwnEvents({ over, director }: { over: boolean; director: boolean }) {
  const [events, setEvents] = useState<Competition[] | 'loading' | 'failed'>('loading')
  const load = useCallback(() => void fetchEvents().then(setEvents), [])
  useEffect(load, [load])
  useLoading(events === 'loading')

  // Most directors only run events, so this would tell them nothing.
  if (director && (events === 'loading' || events.length === 0)) return null
  return (
    <section className="profile" aria-labelledby="my-events-heading">
      <h2 id="my-events-heading">{over ? 'Events you played in' : 'Events you play in'}</h2>
      {events === 'failed' && (
        <>
          <p role="alert">Could not load the events you play in.</p>
          <button type="button" className="button" onClick={load}>
            Try again
          </button>
        </>
      )}
      {typeof events !== 'string' && (over ? <Past events={past(events)} /> : <Upcoming events={events} />)}
    </section>
  )
}

function Past({ events }: { events: Competition[] }) {
  if (events.length === 0) return <p>No past events.</p>
  return (
    <Paged items={events} label="events you played in">
      {(shown) => <List events={shown} label="Past" />}
    </Paged>
  )
}

function Upcoming({ events }: { events: Competition[] }) {
  if (events.length === 0) {
    return (
      <p>
        None yet. Tournaments and leagues show up here when a director puts you on a team. Directors find you by your
        player profile, which you can create and change in <a href={ACCOUNT_PATH}>your account</a>.
      </p>
    )
  }
  const coming = upcoming(events)
  const tournaments = coming.filter((event) => !isLeague(event))
  const leagues = coming.filter(isLeague)
  return (
    <>
      <h3>Tournaments</h3>
      {tournaments.length > 0 ? <List events={tournaments} label="Tournaments" /> : <p>No upcoming tournaments.</p>}
      <h3>Leagues</h3>
      {leagues.length > 0 ? <List events={leagues} label="Leagues" /> : <p>No current leagues.</p>}
    </>
  )
}

function List({ events, label }: { events: Competition[]; label: string }) {
  return (
    <ul className="editable-list__items" aria-label={label}>
      {events.map((event) => (
        <li key={event.id}>
          <span className="editable-list__name">
            {event.name}
            <span className="editable-list__details">{describe(event)}</span>
            {event.companyName && <span className="editable-list__details">Hosted by {event.companyName}</span>}
          </span>
          {event.joinCode && (
            <a className="button" href={joinLink(event.joinCode)} aria-label={`Open ${event.name}`}>
              Open
            </a>
          )}
        </li>
      ))}
    </ul>
  )
}
