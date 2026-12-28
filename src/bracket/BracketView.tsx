import type { CSSProperties } from 'react'
import { layOut, roundName, type Bracket, type Match, type Placed } from './layout'

type Props = {
  bracket: Bracket
  /** The names of each team's players. Team 1 is first. */
  teams: string[][]
}

const SECTIONS = [
  ['WINNERS', 'Winners bracket'],
  ['LOSERS', 'Losers bracket'],
  ['FINALS', 'Finals'],
] as const

// In rem, so that the drawing grows with the text.
const CARD_WIDTH = 12.5
const CARD_HEIGHT = 7
const COLUMN = CARD_WIDTH + 2
const ROW = CARD_HEIGHT + 1

/** Draws who plays whom. Wide brackets scroll sideways. */
export function BracketView({ bracket, teams }: Props) {
  const lastMatch = bracket.matches.at(-1)
  return (
    <div className="bracket">
      {SECTIONS.map(([section, title]) => {
        const matches = bracket.matches.filter((match) => match.section === section)
        if (matches.length === 0) return null
        const name = bracket.elimination === 'SINGLE' ? 'Bracket' : title
        return (
          <section key={section} aria-label={name}>
            {bracket.elimination === 'DOUBLE' && <h4>{title}</h4>}
            <Drawing bracket={bracket} section={section} name={name} matches={matches} teams={teams} />
          </section>
        )
      })}
      {lastMatch?.ifNeeded && (
        <p className="bracket__note">
          Match {lastMatch.number} is only played if the winner of the losers bracket wins match {lastMatch.number - 1}.
          Then both teams have lost once.
        </p>
      )}
    </div>
  )
}

function Drawing({ bracket, section, name, matches, teams }: Props & { section: Match['section']; name: string; matches: Match[] }) {
  const { placed, columns, rows, lines } = layOut(matches)
  const width = columns * COLUMN - (COLUMN - CARD_WIDTH)
  const height = rows * ROW - (ROW - CARD_HEIGHT)
  return (
    // Focusable, so that a keyboard can scroll it.
    <div className="bracket__scroll" role="group" aria-label={`${name} matches`} tabIndex={0}>
      <div className="bracket__drawing" style={{ width: `${width}rem` }}>
        <svg
          className="bracket__lines"
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: `${width}rem`, height: `${height}rem` }}
          aria-hidden="true"
        >
          {lines.map(({ from, to }) => (
            <path key={from.match.number} d={line(from, to)} />
          ))}
        </svg>
        <ol className="bracket__rounds">
          {Array.from({ length: columns }, (_, column) => (
            <li key={column} style={{ width: `${CARD_WIDTH}rem` }}>
              <h5>{roundName(bracket, section, column + 1, columns)}</h5>
              <ol className="bracket__matches" style={{ height: `${height}rem` }}>
                {placed
                  .filter((place) => place.column === column)
                  .map(({ match, row }) => (
                    <MatchCard key={match.number} match={match} teams={teams} style={{ top: `${row * ROW}rem` }} />
                  ))}
              </ol>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/** From the right edge of one card to the left edge of the next, turning just before it. */
function line(from: Placed, to: Placed) {
  const middle = ({ row }: Placed) => row * ROW + CARD_HEIGHT / 2
  const end = to.column * COLUMN
  const turn = end - (COLUMN - CARD_WIDTH) / 2
  return `M${from.column * COLUMN + CARD_WIDTH} ${middle(from)}H${turn}V${middle(to)}H${end}`
}

function MatchCard({ match, teams, style }: { match: Match; teams: string[][]; style: CSSProperties }) {
  return (
    <li
      className={match.ifNeeded ? 'bracket__match bracket__match--if-needed' : 'bracket__match'}
      style={{ ...style, height: `${CARD_HEIGHT}rem` }}
    >
      <span className="bracket__number">Match {match.number}</span>
      <Side entry={match.first} teams={teams} />
      <Side entry={match.second} teams={teams} />
    </li>
  )
}

function Side({ entry, teams }: { entry: Match['first']; teams: string[][] }) {
  if (entry.team == null) {
    return (
      <div className="bracket__side bracket__side--open">
        {entry.winnerOf != null ? `Winner of match ${entry.winnerOf}` : `Loser of match ${entry.loserOf}`}
      </div>
    )
  }
  const players = teams[entry.team - 1]?.join(', ')
  return (
    <div className="bracket__side">
      <strong>Team {entry.team}</strong>
      {players && (
        <span className="bracket__players" title={players}>
          {players}
        </span>
      )}
    </div>
  )
}
