import { EVENTS_PATH, PAST_EVENTS_PATH } from './eventsPath'

/** The link next to a list of tournaments, from the upcoming ones to the past ones and back. */
export function EventsSwitch({ over }: { over: boolean }) {
  return over ? <a href={EVENTS_PATH}>Upcoming events</a> : <a href={PAST_EVENTS_PATH}>Past events</a>
}
