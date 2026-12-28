import { SKILL_LEVELS } from '../players/skillLevels'
import type { Player } from './rules'

/** Lower case and without accents, so that "jose" finds José. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/**
 * Whether a player fits what was typed. Every word has to be part of their name or be their whole skill level,
 * so "sam bb" finds a Sam who plays BB, and "aa" doesn't find everyone who plays AAA.
 */
export function matches({ name, skillLevel }: Player, search: string): boolean {
  const levels = plain(SKILL_LEVELS[skillLevel]).split(' / ')
  return plain(search)
    .split(/[\s/]+/)
    .filter(Boolean)
    .every((word) => plain(name).includes(word) || levels.includes(word))
}
