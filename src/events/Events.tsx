import { api } from '../api/client'
import type { components } from '../api/schema'
import { SignedInOnly } from '../auth/SignedInOnly'
import { EditableList } from '../components/EditableList'
import { EventForm } from './EventForm'
import { DIVISIONS, FORMATS, mixLabel, type CompetitionRequest } from './options'

type Competition = components['schemas']['Competition']

/** The events that the organizer runs. The API calls them competitions, because leagues will be another kind. */
export function Events() {
  return (
    <SignedInOnly>
      <EditableList
        heading="Your events"
        noun="event"
        addLabel="Create event"
        emptyText="No events yet. Create one to choose its format and division."
        load={() => api.GET('/api/v1/competitions')}
        add={(body: CompetitionRequest) => api.POST('/api/v1/competitions', { body })}
        save={(id, body) => api.PUT('/api/v1/competitions/{id}', { params: { path: { id } }, body })}
        remove={(id) => api.DELETE('/api/v1/competitions/{id}', { params: { path: { id } } })}
        details={describe}
        form={(props) => <EventForm {...props} />}
      />
    </SignedInOnly>
  )
}

function describe({ startsOn, division, format, coedMix }: Competition) {
  // With a time, the date is read in this device's time zone instead of UTC, which could be the day before.
  const date = new Date(`${startsOn}T00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })
  const parts = [date, `${DIVISIONS[division]} ${FORMATS[format].name}`]
  if (coedMix) parts.push(mixLabel(coedMix))
  // Non-breaking spaces, so that narrow screens wrap between the parts and not inside them.
  return parts.map((part) => part.replaceAll(' ', '\u00a0')).join(' · ')
}
