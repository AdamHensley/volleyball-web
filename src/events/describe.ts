import type { components } from '../api/schema'
import { DIVISIONS, FORMATS, mixLabel } from './options'

export type Competition = components['schemas']['Competition']

const time = (startsAt: string, options: Intl.DateTimeFormatOptions) =>
  new Date(startsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', ...options })

/** When an event starts, on the clock where it is. Names the time zone when this device is in another one. */
function startTime({ startsAt, timeZone }: Competition) {
  if (!startsAt || !timeZone) return null
  const there = time(startsAt, { timeZone })
  return there === time(startsAt, {}) ? there : time(startsAt, { timeZone, timeZoneName: 'short' })
}

/** An event's date, start time, division, format and coed mix on one line. */
export function describe(event: Competition) {
  const { startsOn, division, format, coedMix } = event
  // With a time, the date is read in this device's time zone instead of UTC, which could be the day before.
  const date = new Date(`${startsOn}T00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })
  const starts = startTime(event)
  const parts = [starts ? `${date}, ${starts}` : date, `${DIVISIONS[division]} ${FORMATS[format].name}`]
  if (coedMix) parts.push(mixLabel(coedMix))
  // Non-breaking spaces, so that narrow screens wrap between the parts and not inside them.
  return parts.map((part) => part.replaceAll(' ', '\u00a0')).join(' · ')
}
