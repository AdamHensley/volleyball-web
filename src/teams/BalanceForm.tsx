import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../api/client'
import type { Competition } from '../events/describe'
import type { Lineup } from './lineup'
import { PlayerDetails } from './PlayerDetails'
import { countLabel, type Player } from './rules'

type Props = {
  event: Competition
  /** Everyone the division is open to. */
  players: Player[]
  /** Who is ticked at first. */
  playing: string[]
  replacesTeams: boolean
  onBalanced: (lineup: Lineup) => void
  onCancel: () => void
}

/** The teams, or what to tell the organizer when there aren't any. */
async function balance(eventId: string, playerIds: string[]): Promise<Lineup | string> {
  try {
    const { data, error, response } = await api.POST('/api/v1/competitions/{competitionId}/teams/balanced', {
      params: { path: { competitionId: eventId } },
      body: { playerIds },
    })
    if (data) return data.teams.map((team) => team.playerIds)
    if (response.status === 422 && error?.detail) return error.detail
    if (response.status === 401) return 'Your sign-in has expired. Sign out and in again.'
    if (response.status === 400) return 'Your player list has changed. Reload the page and try again.'
  } catch {
    // Offline. The message below fits.
  }
  return 'Could not make teams. Check your connection and try again.'
}

/** Asks who is playing, and has the API split them into teams of even skill. */
export function BalanceForm({ event, players, playing, replacesTeams, onBalanced, onCancel }: Props) {
  const [chosen, setChosen] = useState(new Set(playing))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const heading = useRef<HTMLLegendElement>(null)
  const chosenPlayers = players.filter(({ id }) => chosen.has(id))

  // The button that opened this is gone, so keyboards and screen readers continue from the top.
  useEffect(() => heading.current?.focus(), [])

  function choose(next: Set<string>) {
    setChosen(next)
    setError(null)
  }

  function toggle(id: string) {
    const next = new Set(chosen)
    if (!next.delete(id)) next.add(id)
    choose(next)
  }

  async function submit(submitted: FormEvent) {
    submitted.preventDefault()
    setBusy(true)
    setError(null)
    const result = await balance(
      event.id,
      chosenPlayers.map(({ id }) => id),
    )
    if (typeof result !== 'string') return onBalanced(result)
    setError(result)
    setBusy(false)
  }

  return (
    <form className="balance" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend ref={heading} tabIndex={-1}>
          Who’s playing?
        </legend>
        <div className="balance__buttons">
          <button type="button" className="button" onClick={() => choose(new Set(players.map(({ id }) => id)))}>
            Select all
          </button>
          <button type="button" className="button" onClick={() => choose(new Set())}>
            Select none
          </button>
        </div>
        <ul className="teams__players balance__players">
          {players.map((player) => (
            <li key={player.id}>
              <label className="balance__player">
                <input type="checkbox" checked={chosen.has(player.id)} onChange={() => toggle(player.id)} />
                <span>{player.name}</span>
                <PlayerDetails player={player} />
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="balance__actions">
        <p role="status">{chosenPlayers.length ? `${countLabel(chosenPlayers)} playing` : 'Nobody chosen yet'}</p>
        {error && (
          <p role="alert" className="teams__error">
            {error}
          </p>
        )}
        {replacesTeams && <p className="teams__hint">This replaces the teams you have now. You can undo it.</p>}
        <div className="balance__buttons">
          <button type="submit" className="button" disabled={busy || chosenPlayers.length === 0}>
            {busy ? 'Making teams…' : 'Make teams'}
          </button>
          <button type="button" className="button" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </form>
  )
}
