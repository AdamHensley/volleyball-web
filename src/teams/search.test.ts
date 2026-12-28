import { expect, it } from 'vitest'
import type { Player } from './rules'
import { matches } from './search'

const player = (name: string, skillLevel: Player['skillLevel']) => ({ id: '1', name, gender: 'MAN', skillLevel }) as Player

it.each([
  ['', true],
  ['  ', true],
  ['jos', true],
  ['GARCÍA josé', true],
  ['garcia bb', true],
  ['b', false],
  ['garcia aa', false],
])('finds José García, who plays BB, by "%s": %s', (search, expected) => {
  expect(matches(player('José García', 'BB'), search)).toBe(expected)
})

it('knows both names of the lowest and highest levels, and tells levels apart', () => {
  for (const search of ['c', 'rec', 'c / rec', 'C/Rec']) expect(matches(player('Jo', 'C'), search)).toBe(true)
  for (const search of ['aaa', 'open']) expect(matches(player('Jo', 'AAA'), search)).toBe(true)
  expect(matches(player('Jo', 'AAA'), 'aa')).toBe(false)
})
