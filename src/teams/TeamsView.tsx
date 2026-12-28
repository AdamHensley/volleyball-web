import { BracketView } from '../bracket/BracketView'
import type { Bracket } from '../bracket/layout'
import type { Competition } from '../events/describe'
import { JOIN_PATH } from '../join/joinCode'
import { PlayerDetails } from './PlayerDetails'
import type { Player } from './rules'
import type { SaveState } from './useSavedLineup'

type Props = {
  event: Competition
  /** The players on each team. Team 1 is first. */
  teams: Player[][]
  bracket: Bracket | null
  saveState: SaveState
}

/** An event's teams and bracket as its director sees them outside edit mode, with nothing to change by accident. */
export function TeamsView({ event, teams, bracket, saveState }: Props) {
  return (
    <>
      {saveState === 'saving' && <p role="status">Saving…</p>}
      {(saveState === 'failed' || saveState === 'signed-out') && (
        <p role="alert" className="teams__error">
          Your last changes to the teams aren’t saved. Turn on edit mode to see why and try again.
        </p>
      )}
      <h3>Teams ({teams.length})</h3>
      {teams.length === 0 && <p>No teams yet. Turn on edit mode to make them.</p>}
      <ul className="teams-view" aria-label="Teams">
        {teams.map((team, index) => (
          <li key={index}>
            <strong>Team {index + 1}</strong>
            {team.length === 0 && <p>No players yet</p>}
            {team.map((player) => (
              <p key={player.id} className="teams-view__player">
                <span>{player.name}</span>
                <PlayerDetails player={player} />
              </p>
            ))}
          </li>
        ))}
      </ul>
      <div id="bracket" className="bracket-editor">
        <h3>Bracket</h3>
        {!bracket && <p>No bracket yet. Turn on edit mode to make one.</p>}
        {bracket && !bracket.published && <p>Only you can see this bracket. Turn on edit mode to publish it.</p>}
        {bracket?.published && (
          <p>
            <span className="teams__ready">✓ Published.</span> Anyone with the event’s code can see it
            {event.joinCode && (
              <>
                {' '}
                on <a href={`${JOIN_PATH}?code=${event.joinCode}`}>the players’ page</a>
              </>
            )}
            .
          </p>
        )}
        {bracket && <BracketView bracket={bracket} teams={teams.map((team) => team.map(({ name }) => name))} />}
      </div>
    </>
  )
}
