import type { components } from '../api/schema'

export type Bracket = components['schemas']['Bracket']
export type Match = components['schemas']['Match']

/** A match's place in a drawing. Rows can fall between two others, so they aren't always whole numbers. */
export type Placed = { match: Match; column: number; row: number }
export type Layout = {
  placed: Placed[]
  columns: number
  rows: number
  /** From a match to the one its winner plays next. */
  lines: { from: Placed; to: Placed }[]
}

/**
 * Places one section of a bracket as a tree: a column for each round, and every match halfway between the ones that
 * lead to it. Matches that nothing in the section leads to take a row each, so byes leave no gaps.
 */
export function layOut(matches: Match[]): Layout {
  const byNumber = new Map(matches.map((match) => [match.number, match]))
  const placed = new Map<number, Placed>()
  const lines: Layout['lines'] = []
  let rows = 0

  function place(match: Match): Placed {
    const before = new Set([match.first, match.second].flatMap(({ winnerOf }) => byNumber.get(winnerOf ?? 0) ?? []))
    const sources = [...before].map(place)
    const row = sources.length > 0 ? sources.reduce((sum, source) => sum + source.row, 0) / sources.length : rows++
    const result = { match, column: match.round - 1, row }
    placed.set(match.number, result)
    lines.push(...sources.map((from) => ({ from, to: result })))
    return result
  }

  // A match comes after the ones that lead to it, so everything leads to the last one.
  const last = matches.at(-1)
  if (last) place(last)
  return {
    placed: matches.flatMap(({ number }) => placed.get(number) ?? []),
    columns: Math.max(0, ...matches.map(({ round }) => round)),
    rows,
    lines,
  }
}

const SINGLE_ROUNDS = ['Final', 'Semifinals', 'Quarterfinals']

/** What to call a round. Rounds count from 1. */
export function roundName({ elimination }: Bracket, section: Match['section'], round: number, rounds: number) {
  if (section === 'FINALS') return round === 1 ? 'Final' : 'If needed'
  if (elimination === 'SINGLE') return SINGLE_ROUNDS[rounds - round] ?? `Round ${round}`
  if (round < rounds) return `Round ${round}`
  return section === 'WINNERS' ? 'Winners final' : 'Losers final'
}

/** The numbers of the teams that play in a bracket. */
export const teamsIn = ({ matches }: Bracket) =>
  new Set(matches.flatMap(({ first, second }) => [first.team, second.team]).filter((team) => team != null))
