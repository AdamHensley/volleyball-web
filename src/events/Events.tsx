import { api } from '../api/client'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { EditableList, type Section } from '../components/EditableList'
import { teamsPath } from '../teams/teamsPath'
import { describe, type Competition } from './describe'
import { EventForm } from './EventForm'
import type { CompetitionRequest } from './options'
import { isLeague, past, upcoming } from './schedule'
import { ShareEvent } from './ShareEvent'

const load = () => api.GET('/api/v1/competitions')

/** What a director can do with one of their events, whether or not it's over. */
const eventProps = {
  noun: 'event',
  load,
  save: (id: string, body: CompetitionRequest) => api.PUT('/api/v1/competitions/{id}', { params: { path: { id } }, body }),
  remove: (id: string) => api.DELETE('/api/v1/competitions/{id}', { params: { path: { id } } }),
  details: describe,
  share: ({ name, joinCode }: Competition) => joinCode && <ShareEvent name={name} code={joinCode} />,
  link: { label: 'Teams', href: ({ id }: Competition) => teamsPath(id) },
}

function tournamentsAndLeagues(events: Competition[]): Section<Competition>[] {
  const coming = upcoming(events)
  return [
    {
      heading: 'Tournaments',
      items: coming.filter((event) => !isLeague(event)),
      emptyText: 'No upcoming tournaments. Create an event to choose its format and division.',
    },
    { heading: 'Leagues', items: coming.filter(isLeague), emptyText: 'No current leagues.' },
  ]
}

const pastEvents = (events: Competition[]): Section<Competition>[] => [
  { items: past(events), emptyText: 'No past events.', pagesOf: 'events you ran' },
]

/** The upcoming events that the organizer runs. The API calls them competitions, because leagues will be another kind. */
export function Events() {
  return (
    <DirectorsOnly>
      <EditableList
        {...eventProps}
        heading="Your events"
        newLabel="Create new event"
        addLabel="Create event"
        add={(body: CompetitionRequest) => api.POST('/api/v1/competitions', { body })}
        sections={tournamentsAndLeagues}
        form={(props) => <EventForm {...props} />}
      />
    </DirectorsOnly>
  )
}

/** The organizer's events that are over, ten at a time. */
export function PastEvents() {
  return (
    <DirectorsOnly>
      <EditableList
        {...eventProps}
        heading="Events you ran"
        sections={pastEvents}
        form={(props) => <EventForm {...props} />}
      />
    </DirectorsOnly>
  )
}
