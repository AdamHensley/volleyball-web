import { useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { EditableList } from '../components/EditableList'
import { Photo } from '../profile/Photo'
import { describePlayer } from './describePlayer'
import { FindPlayers } from './FindPlayers'
import { PlayerForm, type PlayerRequest } from './PlayerForm'

type Player = components['schemas']['Player']

/** The organizer's own player list, which they pick from for every event. */
export function Players() {
  return (
    <DirectorsOnly>
      <PlayerList />
    </DirectorsOnly>
  )
}

function PlayerList() {
  // Counts the players added by searching, so that the list loads again with each one.
  const [added, setAdded] = useState(0)
  return (
    <>
      <section className="editable-list" aria-labelledby="find-players-heading">
        <h2 id="find-players-heading">Find players</h2>
        <FindPlayers onAdded={() => setAdded((count) => count + 1)} />
      </section>
      <EditableList
        key={added}
        id="players"
        heading="Your players"
        noun="player"
        addLabel="Add player"
        note="This list is private. Other directors can’t see it, or use the players you type in here."
        emptyText="No players yet. Add the people you play with, then use them in any event."
        load={() => api.GET('/api/v1/players')}
        add={(body: PlayerRequest) => api.POST('/api/v1/players', { body })}
        save={(id, body) => api.PUT('/api/v1/players/{id}', { params: { path: { id } }, body })}
        remove={(id) => api.DELETE('/api/v1/players/{id}', { params: { path: { id } } })}
        details={(player: Player) => describePlayer(player) + (player.hasProfile ? ' · Has a profile' : '')}
        picture={(player: Player) => player.photoId && <Photo name={player.name} photoId={player.photoId} />}
        form={(props) => <PlayerForm {...props} />}
      />
    </>
  )
}
