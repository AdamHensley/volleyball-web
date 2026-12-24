import type { components } from '../api/schema'

type Schemas = components['schemas']
export type CompetitionRequest = Schemas['CompetitionRequest']
export type Format = CompetitionRequest['format']
export type Division = CompetitionRequest['division']
type CoedMix = Schemas['CoedMix']

export const FORMATS: Record<Format, { name: string; teamSize: number }> = {
  TWOS: { name: '2s', teamSize: 2 },
  FOURS: { name: '4s', teamSize: 4 },
}

export const DIVISIONS: Record<Division, string> = { MENS: 'Men’s', WOMENS: 'Women’s', COED: 'Coed' }

/** Every way to fill a coed team, which needs at least one man and one woman. */
export function coedMixes(format: Format): CoedMix[] {
  const { teamSize } = FORMATS[format]
  return Array.from({ length: teamSize - 1 }, (_, i) => ({ men: i + 1, women: teamSize - i - 1 }))
}

export function mixLabel({ men, women }: CoedMix) {
  return `${men} ${men === 1 ? 'man' : 'men'} + ${women} ${women === 1 ? 'woman' : 'women'}`
}
