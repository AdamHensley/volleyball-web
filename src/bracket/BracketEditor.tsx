import { useState } from 'react'
import { api } from '../api/client'
import type { Competition } from '../events/describe'
import { JOIN_PATH } from '../join/joinCode'
import { BracketView } from './BracketView'
import { teamsIn, type Bracket } from './layout'

type Props = {
  event: Competition
  bracket: Bracket | null
  /** The names of each team's players. Team 1 is first. */
  teams: string[][]
  /** Whether the API has the teams as they are on the page. The bracket is made from the ones it has. */
  teamsSaved: boolean
  onChange: (bracket: Bracket) => void
}

type Answer = { data?: Bracket; error?: unknown; response: Response }

const ELIMINATIONS = [
  ['SINGLE', 'Single elimination', 'One loss and a team is out.'],
  ['DOUBLE', 'Double elimination', 'A team is out after two losses.'],
] as const

function explain({ error, response }: Answer) {
  if (response.status === 401) return 'Your sign-in has expired. Sign out and in again.'
  if (response.status === 409) return 'The bracket is already published. Reload the page to see it.'
  const detail = (error as { detail?: unknown } | undefined)?.detail
  if (response.status === 422 && typeof detail === 'string') return detail
  return 'That didn’t work. Check your connection and try again.'
}

/** Where a director makes an event's bracket, looks it over and publishes it. */
export function BracketEditor({ event, bracket, teams, teamsSaved, onChange }: Props) {
  const [elimination, setElimination] = useState<Bracket['elimination']>(bracket?.elimination ?? 'SINGLE')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const params = { path: { competitionId: event.id } }

  async function run(request: () => Promise<Answer>) {
    setBusy(true)
    setError(null)
    try {
      const answer = await request()
      if (answer.data) onChange(answer.data)
      else setError(explain(answer))
    } catch {
      setError('That didn’t work. Check your connection and try again.')
    }
    setBusy(false)
  }

  const make = () =>
    run(() => api.PUT('/api/v1/competitions/{competitionId}/bracket', { params, body: { elimination } }))
  const publish = () => run(() => api.PUT('/api/v1/competitions/{competitionId}/bracket/publication', { params }))
  const unpublish = () => run(() => api.DELETE('/api/v1/competitions/{competitionId}/bracket/publication', { params }))

  const filled = teams.flatMap((players, index) => (players.length > 0 ? [index + 1] : []))
  const playing = bracket && teamsIn(bracket)
  const missing = playing ? filled.filter((team) => !playing.has(team)) : []
  const disabled = busy || !teamsSaved

  return (
    <section className="bracket-editor" aria-label="Tournament bracket">
      <h3>Bracket</h3>
      {bracket?.published ? (
        <>
          <p>
            <span className="teams__ready">✓ Published.</span> Anyone with the event’s code can see the bracket and who
            is on each team. You can still move players between teams. To add or remove teams, or to make a new bracket,
            unpublish this one first.
          </p>
          <div className="balance__buttons">
            {event.joinCode && (
              <a className="button" href={`${JOIN_PATH}?code=${event.joinCode}`}>
                See what players see
              </a>
            )}
            <button type="button" className="button" disabled={disabled} onClick={unpublish}>
              Unpublish
            </button>
          </div>
        </>
      ) : (
        <>
          <fieldset className="bracket-editor__options">
            <legend>How many losses put a team out?</legend>
            {ELIMINATIONS.map(([value, label, hint]) => (
              <label key={value} className="balance__player">
                <input
                  type="radio"
                  name="elimination"
                  checked={elimination === value}
                  onChange={() => setElimination(value)}
                />
                <span>
                  {label}
                  <span className="editable-list__details">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="teams__hint">
            Teams are ranked by the total skill of their players. The best ones get any byes and meet as late as possible.
          </p>
          {filled.length < 2 && <p>Put players on at least 2 teams first.</p>}
          <div className="balance__buttons">
            <button type="button" className="button" disabled={disabled || filled.length < 2} onClick={make}>
              {bracket ? 'Make a new bracket' : 'Make bracket'}
            </button>
            {bracket && (
              <button type="button" className="button button--primary" disabled={disabled} onClick={publish}>
                Publish bracket
              </button>
            )}
          </div>
          {bracket && (
            <p>
              Only you can see this bracket. Publishing it shows the bracket, and who is on each team, to anyone with the
              event’s code.
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="teams__error">
          {error}
        </p>
      )}
      {missing.length > 0 && (
        <p className="bracket-editor__missing">
          Not in this bracket: {missing.map((team) => `Team ${team}`).join(', ')}.{' '}
          {bracket?.published ? 'Unpublish it and make' : 'Make'} a new one to include every team that has players.
        </p>
      )}
      {bracket && <BracketView bracket={bracket} teams={teams} />}
    </section>
  )
}
