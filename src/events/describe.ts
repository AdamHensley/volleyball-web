import type { components } from '../api/schema'
import { DIVISIONS, FORMATS, mixLabel } from './options'

export type Competition = components['schemas']['Competition']

/** An event's date, division, format and coed mix on one line. */
export function describe({ startsOn, division, format, coedMix }: Competition) {
  // With a time, the date is read in this device's time zone instead of UTC, which could be the day before.
  const date = new Date(`${startsOn}T00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })
  const parts = [date, `${DIVISIONS[division]} ${FORMATS[format].name}`]
  if (coedMix) parts.push(mixLabel(coedMix))
  // Non-breaking spaces, so that narrow screens wrap between the parts and not inside them.
  return parts.map((part) => part.replaceAll(' ', '\u00a0')).join(' · ')
}
