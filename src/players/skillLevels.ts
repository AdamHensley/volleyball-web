import type { components } from '../api/schema'

export type SkillLevel = components['schemas']['Player']['skillLevel']

/** What each level is called, lowest first. */
export const SKILL_LEVELS: Record<SkillLevel, string> = {
  C: 'C / Rec',
  B: 'B',
  BB: 'BB',
  A: 'A',
  AA: 'AA',
  AAA: 'AAA / Open',
}
