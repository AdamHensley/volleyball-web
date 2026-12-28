import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { Photo } from '../profile/Photo'
import { describePlayer } from './describePlayer'

type Player = components['schemas']['Player']
type Found = components['schemas']['FoundProfile']

/** As many as the API sends for one search. */
const MOST_FOUND = 20

function problem(status: number | undefined, otherwise: string) {
  if (status === 401) return 'Your sign-in has expired. Sign out and in again.'
  if (status === 403) return 'You’re no longer a director. Reload the page to ask again.'
  return otherwise
}

/** Finds players who made their own profile, and adds them to the director's list. */
export function FindPlayers({ onAdded }: { onAdded: (player: Player) => void }) {
  const [found, setFound] = useState<Found[] | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('search')).trim()
    setBusy(true)
    const { data, response } = await api
      .POST('/api/v1/profiles/search', { body: { name } })
      .catch(() => ({ data: undefined, response: undefined }))
    setBusy(false)
    setError(data ? null : problem(response?.status, 'Could not search. Please try again.'))
    if (!data) return
    setFound(data)
    if (data.length === 0) setMessage(`No player profiles match “${name}”.`)
    else if (data.length === MOST_FOUND) setMessage(`Showing the first ${MOST_FOUND}. Type more of the name to narrow it down.`)
    else setMessage(`${data.length} ${data.length === 1 ? 'player' : 'players'} found`)
  }

  async function add(profile: Found) {
    setBusy(true)
    const { data, response } = await api
      .POST('/api/v1/players/from-profile', { body: { profileId: profile.id } })
      .catch(() => ({ data: undefined, response: undefined }))
    setBusy(false)
    setError(data ? null : problem(response?.status, `Could not add ${profile.name}. Please try again.`))
    if (!data) return
    setFound((all) => all && all.map((other) => (other.id === profile.id ? { ...other, onYourList: true } : other)))
    setMessage(`Added ${data.name} to your players.`)
    onAdded(data)
  }

  return (
    <>
      <p>Search for players who made their own profile, and add them to your players.</p>
      <form className="find-players" onSubmit={search}>
        <label htmlFor="find-players">Player’s name</label>
        <div className="join-form__row">
          <input
            id="find-players"
            name="search"
            type="search"
            autoComplete="off"
            required
            minLength={2}
            maxLength={80}
            pattern=".*\S.*\S.*"
            title="Enter at least 2 characters"
          />
          <button type="submit" className="button" disabled={busy}>
            Search
          </button>
        </div>
      </form>
      {error && (
        <p className="editable-list__error" role="alert">
          {error}
        </p>
      )}
      <p role="status">{message}</p>
      {found !== null && found.length > 0 && (
        <ul className="editable-list__items" aria-label="Players found">
          {found.map((profile) => (
            <li key={profile.id}>
              <Photo name={profile.name} photoId={profile.photoId} />
              <span className="editable-list__name">
                {profile.name}
                <span className="editable-list__details">{describePlayer(profile)}</span>
              </span>
              {profile.onYourList ? (
                <span className="editable-list__details">On your list</span>
              ) : (
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  aria-label={`Add ${profile.name}`}
                  onClick={() => add(profile)}
                >
                  Add
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
