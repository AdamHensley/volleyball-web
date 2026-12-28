import type { components } from '../api/schema'
import type { Competition } from '../events/describe'
import { DIVISIONS } from '../events/options'

export type Player = components['schemas']['Player']
type Gender = Player['gender']
type Rules = Pick<Competition, 'division' | 'teamSize' | 'coedMix'>

const NOUNS: Record<Gender, { one: string; many: string }> = {
  MAN: { one: 'man', many: 'men' },
  WOMAN: { one: 'woman', many: 'women' },
}

/** How many of each gender a full team has. */
function places({ division, teamSize, coedMix }: Rules): Record<Gender, number> {
  if (coedMix) return { MAN: coedMix.men, WOMAN: coedMix.women }
  return division === 'MENS' ? { MAN: teamSize, WOMAN: 0 } : { MAN: 0, WOMAN: teamSize }
}

/** Whether the event's division is open to this player. */
export const canPlay = (rules: Rules, player: Player) => places(rules)[player.gender] > 0

const joined = (parts: string[]) => parts.join(' and ')

/** Such as "1 man and 2 women". Empty when there are no players. */
export function countLabel(players: Player[]): string {
  const parts = (['MAN', 'WOMAN'] as const).map((gender) => {
    const count = players.filter((player) => player.gender === gender).length
    return count > 0 ? `${count} ${NOUNS[gender][count === 1 ? 'one' : 'many']}` : ''
  })
  return joined(parts.filter(Boolean))
}

/** What a team has to change to fit the event's size and coed mix. Empty when it fits. */
export function problems(rules: Rules, team: Player[]): string[] {
  const needed = places(rules)
  const missing: string[] = []
  const extra: string[] = []
  const found: string[] = []
  for (const gender of ['MAN', 'WOMAN'] as const) {
    const count = team.filter((player) => player.gender === gender).length
    const difference = needed[gender] - count
    const noun = NOUNS[gender][Math.abs(difference) === 1 ? 'one' : 'many']
    if (needed[gender] === 0) {
      if (count > 0) found.push(`${DIVISIONS[rules.division]} teams can’t have ${NOUNS[gender].many}`)
    } else if (difference > 0) missing.push(`${difference} more ${noun}`)
    else if (difference < 0) extra.push(`${-difference} ${noun} too many`)
  }
  if (extra.length) found.unshift(`Has ${joined(extra)}`)
  if (missing.length) found.unshift(`Needs ${joined(missing)}`)
  return found
}
