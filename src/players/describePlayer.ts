import type { components } from '../api/schema'
import { SKILL_LEVELS } from './skillLevels'

type Player = Pick<components['schemas']['Player'], 'gender' | 'skillLevel'> & { city?: string; state?: string }

const GENDERS: Record<Player['gender'], string> = { WOMAN: 'Woman', MAN: 'Man' }

/** A player's gender, skill level and, if known, where they live. */
export function describePlayer({ gender, skillLevel, city, state }: Player) {
  const parts = [GENDERS[gender], SKILL_LEVELS[skillLevel]]
  if (city) parts.push(`${city}, ${state}`)
  return parts.join(' · ')
}
