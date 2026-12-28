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

/** For dropdowns. */
export const SKILL_LEVEL_OPTIONS = Object.entries(SKILL_LEVELS) as [SkillLevel, string][]

/** For dropdowns. */
export const GENDER_OPTIONS: [components['schemas']['Player']['gender'], string][] = [
  ['WOMAN', 'Woman'],
  ['MAN', 'Man'],
]
