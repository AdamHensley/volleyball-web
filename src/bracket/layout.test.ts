import { expect, it } from 'vitest'
import { layOut, roundName, teamsIn, type Bracket, type Match } from './layout'

type Side = Partial<Match['first']>
const match = (number: number, round: number, first: Side, second: Side, section: Match['section'] = 'WINNERS') =>
  ({ number, section, round, ifNeeded: false, first, second }) as Match

const rows = (matches: Match[]) =>
  Object.fromEntries(layOut(matches).placed.map(({ match, column, row }) => [match.number, [column, row]]))

it('puts each match halfway between the two that lead to it', () => {
  const matches = [
    match(1, 1, { team: 1 }, { team: 4 }),
    match(2, 1, { team: 2 }, { team: 3 }),
    match(3, 2, { winnerOf: 1 }, { winnerOf: 2 }),
  ]
  expect(rows(matches)).toEqual({ 1: [0, 0], 2: [0, 1], 3: [1, 0.5] })
  const { columns, rows: height, lines } = layOut(matches)
  expect([columns, height]).toEqual([2, 2])
  expect(lines.map(({ from, to }) => [from.match.number, to.match.number])).toEqual([[1, 3], [2, 3]])
})

it('leaves no gap for byes', () => {
  // Five teams: the best three have a bye.
  const matches = [
    match(1, 1, { team: 4 }, { team: 5 }),
    match(2, 2, { team: 1 }, { winnerOf: 1 }),
    match(3, 2, { team: 2 }, { team: 3 }),
    match(4, 3, { winnerOf: 2 }, { winnerOf: 3 }),
  ]
  expect(rows(matches)).toEqual({ 1: [0, 0], 2: [1, 0], 3: [1, 1], 4: [2, 0.5] })
  expect(layOut(matches).rows).toBe(2)
})

it('draws no line from the winners bracket into the losers bracket', () => {
  const { lines, rows: height } = layOut([
    match(4, 1, { loserOf: 1 }, { loserOf: 2 }, 'LOSERS'),
    match(5, 2, { winnerOf: 4 }, { loserOf: 3 }, 'LOSERS'),
  ])
  expect(lines).toHaveLength(1)
  expect(height).toBe(1)
})

it('draws one line to a second final between the same two teams', () => {
  const { lines, rows: height } = layOut([
    match(6, 1, { winnerOf: 3 }, { winnerOf: 5 }, 'FINALS'),
    match(7, 2, { winnerOf: 6 }, { loserOf: 6 }, 'FINALS'),
  ])
  expect(lines).toHaveLength(1)
  expect(height).toBe(1)
})

it('names the rounds', () => {
  const single = { elimination: 'SINGLE' } as Bracket
  const double = { elimination: 'DOUBLE' } as Bracket
  expect([1, 2, 3, 4].map((round) => roundName(single, 'WINNERS', round, 4))).toEqual([
    'Round 1', 'Quarterfinals', 'Semifinals', 'Final',
  ])
  expect(roundName(double, 'WINNERS', 2, 2)).toBe('Winners final')
  expect(roundName(double, 'LOSERS', 1, 2)).toBe('Round 1')
  expect(roundName(double, 'LOSERS', 2, 2)).toBe('Losers final')
  expect(roundName(double, 'FINALS', 2, 2)).toBe('If needed')
})

it('knows which teams are in', () => {
  const matches = [match(1, 1, { team: 4 }, { team: 2 }), match(2, 2, { team: 1 }, { winnerOf: 1 })]
  expect([...teamsIn({ matches } as Bracket)].sort()).toEqual([1, 2, 4])
})
