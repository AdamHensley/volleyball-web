import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
} from '@dnd-kit/core'
import { useState, type ReactNode } from 'react'
import type { Competition } from '../events/describe'
import { BalanceForm } from './BalanceForm'
import { move, type Lineup, type Place } from './lineup'
import { PlayerDetails } from './PlayerDetails'
import { canPlay, problems, type Player } from './rules'
import { matches } from './search'
import type { SavedLineup, SaveState } from './useSavedLineup'

type Props = {
  event: Competition
  players: Player[]
  saved: SavedLineup
  /** Whether the bracket is published. The number of teams can't change then, but players can still move. */
  published: boolean
}

/** How many players on teams a search names. One letter can fit most of them, and the list needs the room. */
const MOST_NAMED = 5

const BALANCE_BUTTON = 'balance-teams'

const chipId = (playerId: string) => `player-${playerId}`

// Without these, dnd kit reads out player IDs. Screen readers use the buttons instead of dragging.
const silent = () => undefined
const SILENT = { onDragStart: silent, onDragOver: silent, onDragEnd: silent, onDragCancel: silent }

// The place under the finger. The dragged player's own outline decides only when that is between places.
const underPointer: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length ? hits : rectIntersection(args)
}

/**
 * Puts players on teams by dragging, or by choosing a player and then a place. The second way also works
 * with a keyboard or screen reader, and saves dragging down a long page.
 */
export function TeamBuilder({ event, players, saved, published }: Props) {
  const { lineup, change, state, retry } = saved
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [balancing, setBalancing] = useState(false)
  // The teams before the last balancing, and the ones it made. Any other change makes them out of date.
  const [balanced, setBalanced] = useState<{ before: Lineup; after: Lineup } | null>(null)
  const sensors = useSensors(
    // A few pixels of movement, so that a click still chooses the player.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Press and hold, so that a swipe still scrolls the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  )

  const chosen = players.find(({ id }) => id === chosenId)
  const dragged = players.find(({ id }) => id === draggedId)
  const placed = new Set(lineup.flat())
  const waiting = players.filter((player) => !placed.has(player.id))
  const available = waiting.filter((player) => canPlay(event, player))
  const found = available.filter((player) => matches(player, search))
  const ineligible = waiting.length - available.length
  const teams = lineup.map((ids) => players.filter(({ id }) => ids.includes(id)))
  const open = players.filter((player) => canPlay(event, player))
  const playing = open.filter((player) => placed.has(player.id))
  const ready = teams.filter((team) => problems(event, team).length === 0).length

  function put(playerId: string, place: Place) {
    change(move(lineup, playerId, place))
    setChosenId(null)
    // The button that was pressed is gone, so keyboards continue from the player.
    requestAnimationFrame(() => document.getElementById(chipId(playerId))?.focus({ preventScroll: true }))
  }

  function closeBalancing() {
    setBalancing(false)
    // The form's buttons are gone, so keyboards continue from the one that opened it.
    requestAnimationFrame(() => document.getElementById(BALANCE_BUTTON)?.focus())
  }

  function replaceWith(after: Lineup) {
    change(after)
    setBalanced({ before: lineup, after })
    closeBalancing()
  }

  const chips = (group: Player[]) =>
    group.length > 0 && (
      <ul className="teams__players">
        {group.map((player) => (
          <li key={player.id}>
            <PlayerChip
              player={player}
              chosen={player.id === chosenId}
              onChoose={() => setChosenId(player.id === chosenId ? null : player.id)}
            />
          </li>
        ))}
      </ul>
    )

  const putButton = (place: Place, label: string) =>
    chosen && (
      <button type="button" className="button teams__put" onClick={() => put(chosen.id, place)}>
        {label}
      </button>
    )

  if (balancing) {
    return (
      <BalanceForm
        event={event}
        players={open}
        playing={(playing.length > 0 ? playing : open).map(({ id }) => id)}
        replacesTeams={placed.size > 0}
        onBalanced={replaceWith}
        onCancel={closeBalancing}
      />
    )
  }

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ announcements: SILENT }}
      collisionDetection={underPointer}
      onDragStart={({ active }) => {
        setChosenId(null)
        setDraggedId(String(active.id))
      }}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={({ active, over }) => {
        setDraggedId(null)
        if (over) put(String(active.id), over.data.current?.place as Place)
      }}
    >
      <p>Drag players onto teams. On a phone, press and hold first. You can also tap a player, then tap where they go.</p>
      <p className="teams__hint">
        {published
          ? 'The bracket is published, so people with the event’s code see who is on which team.'
          : 'People with the event’s code see the names of everyone on a team. They see who is on which team once you publish the bracket.'}
      </p>
      {open.length > 0 && !published && (
        <div className="balance__buttons">
          <button
            id={BALANCE_BUTTON}
            type="button"
            className="button"
            onClick={() => {
              setChosenId(null)
              setBalancing(true)
            }}
          >
            Make balanced teams
          </button>
          {balanced?.after === lineup && (
            <button type="button" className="button" onClick={() => change(balanced.before)}>
              Undo balanced teams
            </button>
          )}
        </div>
      )}
      <SaveStatus state={state} onRetry={retry} />
      <div className="teams__board">
        <DropArea place="none" label="Not on a team">
          <h3>
            Not on a team ({found.length < available.length && `${found.length} of `}
            {available.length})
          </h3>
          {players.length > 0 && (
            <input
              type="search"
              className="teams__search"
              aria-label="Search players"
              placeholder="Search by name or skill level"
              autoComplete="off"
              value={search}
              onChange={(change) => setSearch(change.target.value)}
            />
          )}
          {found.length > 0 && <div className="teams__scroll">{chips(found)}</div>}
          {search.trim() && <SearchNotes search={search} noneFound={found.length === 0} teams={teams} />}
          {available.length === 0 && !search.trim() && (
            <p>
              {players.length === 0 ? (
                <>
                  Your player list is empty. <a href="/">Add players</a> first.
                </>
              ) : placed.size > 0 ? (
                'Everyone who can play is on a team.'
              ) : (
                'Nobody on your player list can play in this division.'
              )}
            </p>
          )}
          {ineligible > 0 && (
            <p className="teams__hint">
              Not shown: {ineligible} {ineligible === 1 ? 'player' : 'players'} who can’t play in this division.
            </p>
          )}
          {chosen && placed.has(chosen.id) && putButton('none', `Take ${chosen.name} off their team`)}
        </DropArea>
        <div className="teams__list">
          {teams.length > 0 && (
            <p role="status">
              {ready} of {teams.length} {teams.length === 1 ? 'team' : 'teams'} ready
            </p>
          )}
          {teams.map((team, index) => {
            const name = `Team ${index + 1}`
            const wrong = problems(event, team)
            return (
              <DropArea key={index} place={index} label={name}>
                <div className="teams__heading">
                  <h3>{name}</h3>
                  {!published && (
                    <button
                      type="button"
                      className="button button--remove"
                      aria-label={`Remove ${name}`}
                      onClick={() => change(lineup.filter((_, other) => other !== index))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {chips(team)}
                {wrong.length === 0 ? (
                  <p className="teams__ready">✓ Ready</p>
                ) : (
                  <ul className="teams__problems" aria-label={`Problems with ${name}`}>
                    {wrong.map((problem) => (
                      <li key={problem}>{problem}</li>
                    ))}
                  </ul>
                )}
                {chosen && !team.includes(chosen) && putButton(index, `Put ${chosen.name} on ${name}`)}
              </DropArea>
            )
          })}
          {!published && (
            <DropArea place="new" label="New team">
              {putButton('new', `Put ${chosen?.name} on a new team`) || (
                <button type="button" className="button teams__put" onClick={() => change([...lineup, []])}>
                  Add team
                </button>
              )}
            </DropArea>
          )}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="player-chip player-chip--dragged">
            <ChipText player={dragged} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

/** Says where players who fit the search are when they aren't in the list, because they are already on a team. */
function SearchNotes({ search, noneFound, teams }: { search: string; noneFound: boolean; teams: Player[][] }) {
  const placed = teams.flatMap((team, index) =>
    team.filter((player) => matches(player, search)).map((player) => ({ ...player, team: `Team ${index + 1}` })),
  )
  return (
    <div role="status">
      {noneFound && <p>No one without a team matches “{search.trim()}”.</p>}
      {placed.length > 0 && (
        <p className="teams__hint">
          Already on a team:{' '}
          {placed
            .slice(0, MOST_NAMED)
            .map(({ name, team }) => `${name} (${team})`)
            .join(', ')}
          {placed.length > MOST_NAMED && ` and ${placed.length - MOST_NAMED} more`}
        </p>
      )}
    </div>
  )
}

function DropArea({ place, label, children }: { place: Place; label: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `place-${place}`, data: { place } })
  return (
    <section ref={setNodeRef} className={isOver ? 'teams__area teams__area--over' : 'teams__area'} aria-label={label}>
      {children}
    </section>
  )
}

function PlayerChip({ player, chosen, onChoose }: { player: Player; chosen: boolean; onChoose: () => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: player.id })
  return (
    <button
      ref={setNodeRef}
      id={chipId(player.id)}
      type="button"
      className={isDragging ? 'player-chip player-chip--moving' : 'player-chip'}
      aria-pressed={chosen}
      onClick={onChoose}
      {...listeners}
    >
      <ChipText player={player} />
    </button>
  )
}

function ChipText({ player }: { player: Player }) {
  return (
    <>
      <span>{player.name}</span>
      <PlayerDetails player={player} />
    </>
  )
}

function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === 'signed-out') {
    return (
      <p role="alert" className="teams__error">
        Your last changes aren’t saved, because your sign-in has expired. Sign out and in again.
      </p>
    )
  }
  if (state === 'failed') {
    return (
      <div className="teams__error">
        <p role="alert">Could not save your last changes. Check your connection and try again, or reload the page.</p>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  }
  return <p className="teams__hint">{state === 'saving' ? 'Saving…' : 'Changes are saved as you make them.'}</p>
}
