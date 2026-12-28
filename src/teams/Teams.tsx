import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { SignIn } from '../auth/SignIn'
import { useAccount } from '../auth/useAccount'
import { BracketEditor } from '../bracket/BracketEditor'
import type { Bracket } from '../bracket/layout'
import { Page } from '../components/Page'
import { useHashTarget } from '../components/useHashTarget'
import { describe, type Competition } from '../events/describe'
import { useLoading } from '../navigation/useNavigation'
import { FindPlayers } from '../players/FindPlayers'
import { EditSwitch } from './EditSwitch'
import { EventDetails } from './EventDetails'
import type { Lineup } from './lineup'
import type { Player } from './rules'
import { TeamBuilder } from './TeamBuilder'
import { TeamsView } from './TeamsView'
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

/** The page of one of the organizer's events, with its teams and bracket. */
export function Teams({ eventId }: { eventId: string }) {
  return (
    <DirectorsOnly
      otherwise={
        <Page>
          <h1>Your event</h1>
          <SignIn />
        </Page>
      }
    >
      <EventTeams eventId={eventId} />
    </DirectorsOnly>
  )
}

function EventTeams({ eventId }: { eventId: string }) {
  const [state, setState] = useState<State>('loading')
  const open = useCallback(() => void load(eventId).then(setState), [eventId])
  useEffect(open, [open])
  useLoading(state === 'loading')
  const { account } = useAccount()
  const [editing, setEditing] = useState(false)
  const opened = typeof state === 'object'
  useHashTarget(opened)
  // From the latest state, because a player and the event's details can be saved at the same time.
  const change = (update: Update) => setState((now) => (typeof now === 'object' ? update(now) : now))

  return (
    <Page
      wide
      company={typeof account === 'string' ? undefined : account.companyName}
      links={opened ? [{ label: 'Bracket', href: '#bracket' }] : []}
      action={opened && <EditSwitch on={editing} onChange={setEditing} />}
    >
      <EventContent state={state} editing={editing} onChange={change} onRetry={open} />
    </Page>
  )
}

type Update = (now: Loaded) => Loaded

type ContentProps = {
  state: State
  editing: boolean
  onChange: (update: Update) => void
  onRetry: () => void
}

function EventContent({ state, editing, onChange, onRetry }: ContentProps) {
  if (state === 'loading') return null
  if (state === 'not-found') return <p role="alert">This isn’t one of your events. It may have been removed.</p>
  if (state === 'failed') {
    return (
      <div className="teams">
        <p role="alert">Could not load the teams. Check your connection and try again.</p>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  }
  return (
    <section className="teams">
      <h1>{state.event.name}</h1>
      <p className="teams__details">{describe(state.event)}</p>
      {editing && (
        <>
          <EventDetails event={state.event} onChange={(event) => onChange((now) => ({ ...now, event }))} />
          <details className="editable-list teams__find">
            <summary>Find more players</summary>
            <FindPlayers
              onAdded={(player) =>
                onChange((now) => ({
                  ...now,
                  players: [...now.players.filter(({ id }) => id !== player.id), player].sort(byName),
                }))
              }
            />
          </details>
        </>
      )}
      <TeamsAndBracket {...state} editing={editing} />
    </section>
  )
}

function TeamsAndBracket({ event, players, lineup: initial, bracket: initialBracket, editing }: Loaded & { editing: boolean }) {
  const saved = useSavedLineup(event.id, initial)
  const [bracket, setBracket] = useState(initialBracket)

  function change(lineup: Lineup) {
    // The API removes the bracket too, because the teams that are left get other numbers.
    if (lineup.length !== saved.lineup.length) setBracket(null)
    saved.change(lineup)
  }

  const teams = saved.lineup.map((ids) => players.filter(({ id }) => ids.includes(id)))
  if (!editing) return <TeamsView event={event} teams={teams} bracket={bracket} saveState={saved.state} />
  return (
    <>
      <TeamBuilder event={event} players={players} saved={{ ...saved, change }} published={bracket?.published ?? false} />
      <div id="bracket">
        <BracketEditor
          event={event}
          bracket={bracket}
          teams={teams.map((team) => team.map(({ name }) => name))}
          teamsSaved={saved.state === 'saved'}
          onChange={setBracket}
        />
      </div>
    </>
  )
}
