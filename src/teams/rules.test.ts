import { expect, it } from 'vitest'
import { move } from './lineup'
import { canPlay, countLabel, problems, type Player } from './rules'

const mens2s = { division: 'MENS', teamSize: 2, coedMix: undefined } as const
const womens4s = { division: 'WOMENS', teamSize: 4, coedMix: undefined } as const
const coed4s = { division: 'COED', teamSize: 4, coedMix: { men: 2, women: 2 } } as const
const coed1And3 = { ...coed4s, coedMix: { men: 1, women: 3 } } as const

/** Builds a team from letters, such as "MMW" for two men and a woman. */
const team = (letters: string): Player[] =>
  [...letters].map((letter, i) => ({
    id: String(i), name: letter, gender: letter === 'M' ? 'MAN' : 'WOMAN', skillLevel: 'B', hasProfile: false,
  }))

it.each([
  [mens2s, 'MM', []],
  [mens2s, '', ['Needs 2 more men']],
  [mens2s, 'M', ['Needs 1 more man']],
  [mens2s, 'MMM', ['Has 1 man too many']],
  [mens2s, 'MMW', ['Men’s teams can’t have women']],
  [mens2s, 'MW', ['Needs 1 more man', 'Men’s teams can’t have women']],
  [womens4s, 'WWWW', []],
  [womens4s, 'WWWWWW', ['Has 2 women too many']],
  [womens4s, 'WWWM', ['Needs 1 more woman', 'Women’s teams can’t have men']],
  [coed4s, 'MWMW', []],
  [coed4s, 'M', ['Needs 1 more man and 2 more women']],
  // The right size with the wrong mix.
  [coed4s, 'MMMW', ['Needs 1 more woman', 'Has 1 man too many']],
  [coed4s, 'MMMWWW', ['Has 1 man too many and 1 woman too many']],
  [coed1And3, 'MWWW', []],
  [coed1And3, 'MMWW', ['Needs 1 more woman', 'Has 1 man too many']],
])('checks the size and mix: %o with "%s"', (rules, letters, expected) => {
  expect(problems(rules, team(letters))).toEqual(expected)
})

it('knows who can play in each division', () => {
  const [man, woman] = team('MW')
  expect([canPlay(mens2s, man), canPlay(mens2s, woman)]).toEqual([true, false])
  expect([canPlay(womens4s, man), canPlay(womens4s, woman)]).toEqual([false, true])
  expect([canPlay(coed4s, man), canPlay(coed4s, woman)]).toEqual([true, true])
})

it.each([
  ['', ''],
  ['M', '1 man'],
  ['WW', '2 women'],
  ['MMW', '2 men and 1 woman'],
])('counts "%s" as "%s"', (letters, expected) => {
  expect(countLabel(team(letters))).toBe(expected)
})

it('moves a player, who is only ever in one place', () => {
  const lineup = [['a', 'b'], ['c']]
  expect(move(lineup, 'a', 1)).toEqual([['b'], ['c', 'a']])
  expect(move(lineup, 'd', 0)).toEqual([['a', 'b', 'd'], ['c']])
  expect(move(lineup, 'c', 'new')).toEqual([['a', 'b'], [], ['c']])
  expect(move(lineup, 'a', 'none')).toEqual([['b'], ['c']])
})

it('changes nothing when a player is dropped where they were', () => {
  const lineup = [['a'], []]
  expect(move(lineup, 'a', 0)).toBe(lineup)
  expect(move(lineup, 'b', 'none')).toBe(lineup)
})
