import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { BracketEditor } from '../bracket/BracketEditor'
import type { Bracket } from '../bracket/layout'
import { describe, type Competition } from '../events/describe'
import { FindPlayers } from '../players/FindPlayers'
import type { Lineup } from './lineup'
import type { Player } from './rules'
import { TeamBuilder } from './TeamBuilder'
import { useSavedLineup } from './useSavedLineup'

type Loaded = { event: Competition; players: Player[]; lineup: Lineup; bracket: Bracket | null }
/** The same order as the API's. */
const byName = (a: Player, b: Player) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())

type State = Loaded | 'loading' | 'not-found' | 'failed'

async function load(eventId: string): Promise<State> {
  try {
    const params = { path: { competitionId: eventId } }
    const [events, players, teams, bracket] = await Promise.all([
      api.GET('/api/v1/competitions'),
      api.GET('/api/v1/players'),
      api.GET('/api/v1/competitions/{competitionId}/teams', { params }),
      api.GET('/api/v1/competitions/{competitionId}/bracket', { params }),
    ])
    if (!events.data || !players.data) return 'failed'
    const event = events.data.find(({ id }) => id === eventId)
    if (!event) return 'not-found'
    if (!teams.data || !bracket.response.ok) return 'failed'
    return {
      event,
      players: players.data,
      lineup: teams.data.teams.map((team) => team.playerIds),
      // Without a bracket, the API answers with nothing.
      bracket: bracket.data ?? null,
    }
  } catch {
    return 'failed'
  }
}

/** The teams in one of the organizer's events. */
export function Teams({ eventId }: { eventId: string }) {
  return (
    <DirectorsOnly>
      <EventTeams eventId={eventId} />
    </DirectorsOnly>
  )
}

function EventTeams({ eventId }: { eventId: string }) {
  const [state, setState] = useState<State>('loading')
  const open = useCallback(() => void load(eventId).then(setState), [eventId])
  useEffect(open, [open])

  if (state === 'loading') return <p role="status">Loading teams…</p>
  if (state === 'not-found') return <p role="alert">This isn’t one of your events. It may have been removed.</p>
  if (state === 'failed') {
    return (
      <div className="teams">
        <p role="alert">Could not load the teams. Check your connection and try again.</p>
        <button type="button" className="button" onClick={open}>
          Try again
        </button>
      </div>
    )
  }
  return (
    <section className="teams">
      <h2>{state.event.name}</h2>
      <p className="teams__details">{describe(state.event)}</p>
      <details className="editable-list teams__find">
        <summary>Find more players</summary>
        <FindPlayers
          onAdded={(player) =>
            setState({
              ...state,
              players: [...state.players.filter(({ id }) => id !== player.id), player].sort(byName),
            })
          }
        />
      </details>
      <TeamsAndBracket {...state} />
    </section>
  )
}

function TeamsAndBracket({ event, players, lineup: initial, bracket: initialBracket }: Loaded) {
  const saved = useSavedLineup(event.id, initial)
  const [bracket, setBracket] = useState(initialBracket)

  function change(lineup: Lineup) {
    // The API removes the bracket too, because the teams that are left get other numbers.
    if (lineup.length !== saved.lineup.length) setBracket(null)
    saved.change(lineup)
  }

  return (
    <>
      <TeamBuilder event={event} players={players} saved={{ ...saved, change }} published={bracket?.published ?? false} />
      <BracketEditor
        event={event}
        bracket={bracket}
        teams={saved.lineup.map((ids) => players.filter(({ id }) => ids.includes(id)).map(({ name }) => name))}
        teamsSaved={saved.state === 'saved'}
        onChange={setBracket}
      />
    </>
  )
}
