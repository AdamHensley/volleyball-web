import type { Auth } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { auth } from '../auth/firebase'
import { useUser } from '../auth/useUser'
import { PlayerForm } from './PlayerForm'
import { SKILL_LEVELS } from './skillLevels'

type Player = components['schemas']['Player']

const GENDERS: Record<Player['gender'], string> = { WOMAN: 'Woman', MAN: 'Man' }

/** The organizer's own player list, which they pick from for every event. Hidden until they sign in. */
export function Players() {
  return auth && <WhenSignedIn auth={auth} />
}

function WhenSignedIn({ auth }: { auth: Auth }) {
  const user = useUser(auth)
  // The key drops one organizer's players when another signs in.
  return user ? <PlayerList key={user.uid} /> : null
}

/** The list from the API, or undefined if it couldn't be loaded. */
async function fetchPlayers(): Promise<Player[] | undefined> {
  const { data } = await api.GET('/api/v1/players').catch(() => ({ data: undefined }))
  return data
}

function PlayerList() {
  const [players, setPlayers] = useState<Player[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<{ id: string; action: 'edit' | 'remove' } | null>(null)

  function show(latest: Player[] | undefined) {
    if (latest) setPlayers(latest)
    setError(latest ? null : 'Could not load your players.')
  }

  useEffect(() => void fetchPlayers().then(show), [])

  /** Sends a change, then shows the list as the API now has it. */
  async function change(send: () => Promise<{ response: Response }>, failure: string, alsoFine?: number) {
    const response = await send().then(
      (result) => result.response,
      () => null,
    )
    if (!response?.ok && response?.status !== alsoFine) {
      setError(response?.status === 401 ? 'Your sign-in has expired. Sign out and in again.' : failure)
      return false
    }
    setOpen(null)
    show(await fetchPlayers())
    return true
  }

  return (
    <section className="players" aria-labelledby="players-heading">
      <h2 id="players-heading">Your players</h2>
      <PlayerForm
        submitLabel="Add player"
        onSave={(body) =>
          change(() => api.POST('/api/v1/players', { body }), 'Could not add the player. Please try again.')
        }
      />
      {error && (
        <p className="players__error" role="alert">
          {error}
        </p>
      )}
      {players === null &&
        (error ? (
          <button type="button" className="button" onClick={async () => show(await fetchPlayers())}>
            Try again
          </button>
        ) : (
          <p>Loading players…</p>
        ))}
      {players?.length === 0 && <p>No players yet. Add the people you play with, then use them in any event.</p>}
      {players !== null && players.length > 0 && (
        <ul className="players__list">
          {players.map((player) => {
            const action = open?.id === player.id ? open.action : null
            const path = { id: player.id }
            if (action === 'edit') {
              return (
                <li key={player.id}>
                  <PlayerForm
                    player={player}
                    submitLabel="Save"
                    onCancel={() => setOpen(null)}
                    onSave={(body) =>
                      change(
                        () => api.PUT('/api/v1/players/{id}', { params: { path }, body }),
                        'Could not save the player. Please try again.',
                      )
                    }
                  />
                </li>
              )
            }
            return (
              <li key={player.id}>
                <span className="players__who">
                  {player.name}
                  <span className="players__details">
                    {GENDERS[player.gender]} · {SKILL_LEVELS[player.skillLevel]}
                  </span>
                </span>
                {action === 'remove' ? (
                  <>
                    <button
                      type="button"
                      className="button"
                      autoFocus
                      aria-label={`Confirm removing ${player.name}`}
                      onClick={() =>
                        change(
                          () => api.DELETE('/api/v1/players/{id}', { params: { path } }),
                          'Could not remove the player. Please try again.',
                          // Already removed, perhaps on another device.
                          404,
                        )
                      }
                    >
                      Yes, remove
                    </button>
                    <button type="button" className="button" onClick={() => setOpen(null)}>
                      Keep
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="button"
                      aria-label={`Edit ${player.name}`}
                      onClick={() => setOpen({ id: player.id, action: 'edit' })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="button"
                      aria-label={`Remove ${player.name}`}
                      onClick={() => setOpen({ id: player.id, action: 'remove' })}
                    >
                      Remove
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
