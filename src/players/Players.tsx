import { api } from '../api/client'
import type { components } from '../api/schema'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { EditableList } from '../components/EditableList'
import { PlayerForm, type PlayerRequest } from './PlayerForm'
import { SKILL_LEVELS } from './skillLevels'

type Player = components['schemas']['Player']

const GENDERS: Record<Player['gender'], string> = { WOMAN: 'Woman', MAN: 'Man' }

/** The organizer's own player list, which they pick from for every event. */
export function Players() {
  return (
    <DirectorsOnly>
      <EditableList
        heading="Your players"
        noun="player"
        addLabel="Add player"
        note="This list is private. Other directors can’t see or use the players you save here."
        emptyText="No players yet. Add the people you play with, then use them in any event."
        load={() => api.GET('/api/v1/players')}
        add={(body: PlayerRequest) => api.POST('/api/v1/players', { body })}
        save={(id, body) => api.PUT('/api/v1/players/{id}', { params: { path: { id } }, body })}
        remove={(id) => api.DELETE('/api/v1/players/{id}', { params: { path: { id } } })}
        details={(player: Player) => `${GENDERS[player.gender]} · ${SKILL_LEVELS[player.skillLevel]}`}
        form={(props) => <PlayerForm {...props} />}
      />
    </DirectorsOnly>
  )
}
