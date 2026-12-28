import { api } from '../api/client'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { EditableList, type Section } from '../components/EditableList'
import { useNavigate } from '../navigation/useNavigation'
import { teamsPath } from '../teams/teamsPath'
import { describe, type Competition } from './describe'
import { EventForm } from './EventForm'
import { EVENTS_PATH } from './eventsPath'
import { EventsSwitch } from './EventsSwitch'
import type { CompetitionRequest } from './options'
import { past, upcoming } from './schedule'
import { ShareEvent } from './ShareEvent'

const load = () => api.GET('/api/v1/competitions')

/** What a director can do with one of their events, whether or not it's over. */
const eventProps = {
  noun: 'event',
  load,
  save: (id: string, body: CompetitionRequest) => api.PUT('/api/v1/competitions/{id}', { params: { path: { id } }, body }),
  remove: (id: string) => api.DELETE('/api/v1/competitions/{id}', { params: { path: { id } } }),
  details: describe,
  boldNames: true,
  share: ({ name, joinCode }: Competition) => joinCode && <ShareEvent name={name} code={joinCode} />,
  link: { label: 'Teams', href: ({ id }: Competition) => teamsPath(id) },
}

const leagues: Section<Competition> = { heading: 'Leagues', items: [], emptyText: 'Coming soon.' }

const upcomingSections = (events: Competition[]): Section<Competition>[] => [
  {
    heading: 'Tournaments',
    aside: <EventsSwitch over={false} />,
    items: upcoming(events),
    emptyText: 'No upcoming tournaments. Create an event to choose its format and division.',
  },
  leagues,
]

const pastSections = (events: Competition[]): Section<Competition>[] => [
  {
    heading: 'Tournaments',
    aside: <EventsSwitch over />,
    items: past(events),
    emptyText: 'No past tournaments.',
    pagesOf: 'past tournaments you ran',
  },
  leagues,
]

type Props = { /** Lists the tournaments that are over, instead of the others. */ over?: boolean }

/** The events that the organizer runs. The API calls them competitions, because leagues will be another kind. */
export function Events({ over = false }: Props) {
  const navigate = useNavigate()

  async function add(body: CompetitionRequest) {
    const result = await api.POST('/api/v1/competitions', { body })
    // Otherwise the new event would be missing from the list that they come back to.
    if (over && result.response.ok) navigate(EVENTS_PATH)
    return result
  }

  return (
    <DirectorsOnly>
      <EditableList
        {...eventProps}
        heading="Your events"
        newLabel="Create new event"
        addLabel="Create event"
        add={add}
        sections={over ? pastSections : upcomingSections}
        form={(props) => <EventForm {...props} />}
      />
    </DirectorsOnly>
  )
}
