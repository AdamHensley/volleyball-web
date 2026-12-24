import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { describe, type Competition } from '../events/describe'
import { JoinForm } from './JoinForm'

type State = Competition | 'loading' | 'not-found' | 'failed'

async function findEvent(code: string): Promise<State> {
  if (!code) return 'not-found'
  try {
    const { data, response } = await api.GET('/api/v1/join/{code}', { params: { path: { code } } })
    return data ?? (response.status === 404 ? 'not-found' : 'failed')
  } catch {
    return 'failed'
  }
}

/** What players and spectators see when they open an event with its code. */
export function JoinedEvent({ code }: { code: string }) {
  const [event, setEvent] = useState<State>('loading')
  const load = useCallback(() => void findEvent(code).then(setEvent), [code])
  useEffect(load, [load])

  if (event === 'loading') return <p role="status">Opening the event…</p>
  if (event === 'failed') {
    return (
      <div className="joined-event">
        <p role="alert">Could not open the event. Check your connection and try again.</p>
        <button type="button" className="button" onClick={load}>
          Try again
        </button>
      </div>
    )
  }
  if (event === 'not-found') {
    return (
      <div className="joined-event">
        <p role="alert">
          No event has this code. Check it with the organizer. Codes stop working after the event.
        </p>
        <JoinForm />
      </div>
    )
  }
  return (
    <section className="joined-event">
      <h2>{event.name}</h2>
      <p>{describe(event)}</p>
      <p className="joined-event__next">Teams, brackets and live scores will show up here.</p>
    </section>
  )
}
