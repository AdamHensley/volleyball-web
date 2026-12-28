import type { Competition } from './describe'

/** A date on this device, written like an event's date. */
export function dateOf(moment: Date) {
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`
}

/** An event is upcoming until the end of its day, because nothing says how long it lasts. */
export const isPast = ({ startsOn }: Competition, now = new Date()) => startsOn < dateOf(now)

const hasStarted = ({ startsAt }: Competition, now: Date) => !!startsAt && new Date(startsAt) <= now

function bySoonest(a: Competition, b: Competition) {
  return (
    a.startsOn.localeCompare(b.startsOn) ||
    // An event without a time goes after the ones that have one that day.
    (a.startsAt ? Date.parse(a.startsAt) : Infinity) - (b.startsAt ? Date.parse(b.startsAt) : Infinity) ||
    a.name.localeCompare(b.name)
  )
}

/** The events that aren't over, soonest first. */
export const upcoming = <T extends Competition>(events: T[], now = new Date()) =>
  events.filter((event) => !isPast(event, now)).sort(bySoonest)

/** The events that are over, latest first. */
export const past = <T extends Competition>(events: T[], now = new Date()) =>
  events.filter((event) => isPast(event, now)).sort((a, b) => bySoonest(b, a))

// Leagues will be the second type. Until the API has them, there are none.
export const isLeague = ({ type }: Competition) => type !== 'TOURNAMENT'

/** The next event to start. One that started today only counts when nothing else starts today. */
export function nextOf<T extends Competition>(events: T[], now = new Date()): T | undefined {
  const coming = upcoming(events, now)
  return coming.find((event) => event.startsOn === dateOf(now) && !hasStarted(event, now)) ?? coming[0]
}
