import { useCallback, useEffect, useState } from 'react'
import { ACCOUNT_PATH } from '../account/accountPath'
import { api } from '../api/client'
import { useAccount } from '../auth/useAccount'
import { Paged } from '../components/Paged'
import { describe, type Competition } from '../events/describe'
import { EventsSwitch } from '../events/EventsSwitch'
import { past, upcoming } from '../events/schedule'
import { joinLink } from '../join/joinCode'
import { useLoading } from '../navigation/useNavigation'

async function fetchEvents(): Promise<Competition[] | 'failed'> {
  const { data } = await api.GET('/api/v1/me/competitions').catch(() => ({ data: undefined }))
  return data ?? 'failed'
}

type Props = { /** Shows the ones that are over, instead of the others. */ over?: boolean }

/** The tournaments where a director put the signed-in player on a team. */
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
      <h2 id="my-events-heading">Events you play in</h2>
      {events === 'failed' && (
        <>
          <p role="alert">Could not load the events you play in.</p>
          <button type="button" className="button" onClick={load}>
            Try again
          </button>
        </>
      )}
      {typeof events !== 'string' && <Lists events={events} over={over} />}
    </section>
  )
}

function Lists({ events, over }: { events: Competition[]; over: boolean }) {
  return (
    <>
      <div className="section-heading">
        <h3>Tournaments</h3>
        <EventsSwitch over={over} />
      </div>
      {over ? <Past events={past(events)} /> : <Upcoming events={upcoming(events)} isNew={events.length === 0} />}
      <div className="section-heading">
        <h3>Leagues</h3>
      </div>
      <p>Coming soon.</p>
    </>
  )
}

function Past({ events }: { events: Competition[] }) {
  if (events.length === 0) return <p>No past tournaments.</p>
  return (
    <Paged items={events} label="past tournaments you played in">
      {(shown) => <List events={shown} label="Past tournaments" />}
    </Paged>
  )
}

function Upcoming({ events, isNew }: { events: Competition[]; isNew: boolean }) {
  if (events.length > 0) return <List events={events} label="Upcoming tournaments" />
  if (!isNew) return <p>No upcoming tournaments.</p>
  return (
    <p>
      None yet. Tournaments show up here when a director puts you on a team. Directors find you by your player
      profile, which you can create and change in <a href={ACCOUNT_PATH}>your account</a>.
    </p>
  )
}

function List({ events, label }: { events: Competition[]; label: string }) {
  return (
    <ul className="editable-list__items" aria-label={label}>
      {events.map((event) => (
        <li key={event.id}>
          <span className="editable-list__name">
            <strong className="editable-list__title">{event.name}</strong>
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
