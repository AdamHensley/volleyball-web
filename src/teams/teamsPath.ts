const PREFIX = '/teams/'

/** The page where an organizer builds an event's teams. The ID is in the path because emailed sign-in links drop the query. */
export const teamsPath = (eventId: string) => PREFIX + eventId

/** The ID of the event whose teams this page shows, or null on every other page. */
export function eventIdInAddress({ pathname }: { pathname: string }): string | null {
  return pathname.startsWith(PREFIX) ? pathname.slice(PREFIX.length) : null
}
