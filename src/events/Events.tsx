import { api } from '../api/client'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { EditableList } from '../components/EditableList'
import { describe, type Competition } from './describe'
import { EventForm } from './EventForm'
import type { CompetitionRequest } from './options'
import { ShareEvent } from './ShareEvent'
import { teamsPath } from '../teams/teamsPath'

/** The events that the organizer runs. The API calls them competitions, because leagues will be another kind. */
export function Events() {
  return (
    <DirectorsOnly>
      <EditableList
        id="events"
        heading="Your events"
        noun="event"
        newLabel="Create new event"
        addLabel="Create event"
        emptyText="No events yet. Create one to choose its format and division."
        load={() => api.GET('/api/v1/competitions')}
        add={(body: CompetitionRequest) => api.POST('/api/v1/competitions', { body })}
        save={(id, body) => api.PUT('/api/v1/competitions/{id}', { params: { path: { id } }, body })}
        remove={(id) => api.DELETE('/api/v1/competitions/{id}', { params: { path: { id } } })}
        details={describe}
        share={({ name, joinCode }: Competition) => joinCode && <ShareEvent name={name} code={joinCode} />}
        link={{ label: 'Teams', href: ({ id }) => teamsPath(id) }}
        form={(props) => <EventForm {...props} />}
      />
    </DirectorsOnly>
  )
}
