import { useCallback, useEffect, useState } from 'react'
import { ACCOUNT_PATH } from '../account/accountPath'
import { api } from '../api/client'
import { useAccount } from '../auth/useAccount'
import { describe, type Competition } from '../events/describe'
import { joinLink } from '../join/joinCode'

async function fetchEvents(): Promise<Competition[] | 'failed'> {
  const { data } = await api.GET('/api/v1/me/competitions').catch(() => ({ data: undefined }))
  return data ?? 'failed'
}

/** Today on this device, written like an event's date. */
function today() {
  const now = new Date()
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** The tournaments and leagues where a director put the signed-in player on a team. */
export function MyEvents() {
  const { account } = useAccount()
  // The key drops one person's events when another signs in.
  return typeof account === 'string' ? null : <OwnEvents key={account.id} />
}

function OwnEvents() {
  const [events, setEvents] = useState<Competition[] | 'loading' | 'failed'>('loading')
  const load = useCallback(() => void fetchEvents().then(setEvents), [])
  useEffect(load, [load])

  return (
    <section className="profile" aria-labelledby="my-events-heading">
      <h2 id="my-events-heading">Events you play in</h2>
      {events === 'loading' && <p>Loading your events…</p>}
      {events === 'failed' && (
        <>
          <p role="alert">Could not load the events you play in.</p>
          <button type="button" className="button" onClick={load}>
            Try again
          </button>
        </>
      )}
      {typeof events !== 'string' && <Lists events={events} />}
    </section>
  )
}

function Lists({ events }: { events: Competition[] }) {
  if (events.length === 0) {
    return (
      <p>
        None yet. Tournaments and leagues show up here when a director puts you on a team. Directors find you by your
        player profile, which you can create and change in <a href={ACCOUNT_PATH}>your account</a>.
      </p>
    )
  }
  const date = today()
  // The API sends the latest first. What's next matters most, so upcoming events are the other way around.
  const upcoming = events.filter(({ startsOn }) => startsOn >= date).reverse()
  const past = events.filter(({ startsOn }) => startsOn < date)
  return (
    <>
      <h3>Upcoming</h3>
      {upcoming.length > 0 ? <List events={upcoming} label="Upcoming" /> : <p>Nothing coming up.</p>}
      {past.length > 0 && (
        <>
          <h3>Past</h3>
          <List events={past} label="Past" />
        </>
      )}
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
