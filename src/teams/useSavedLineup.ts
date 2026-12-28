import { useCallback, useRef, useState } from 'react'
import { api } from '../api/client'
import { useUnsavedChanges } from '../navigation/unsavedChanges'
import type { Lineup } from './lineup'

export type SaveState = 'saved' | 'saving' | 'failed' | 'signed-out'

async function send(eventId: string, lineup: Lineup): Promise<SaveState> {
  try {
    const { response } = await api.PUT('/api/v1/competitions/{competitionId}/teams', {
      params: { path: { competitionId: eventId } },
      body: { teams: lineup.map((playerIds) => ({ playerIds })) },
    })
    if (response.ok) return 'saved'
    return response.status === 401 ? 'signed-out' : 'failed'
  } catch {
    return 'failed'
  }
}

export type SavedLineup = ReturnType<typeof useSavedLineup>

/** An event's teams, saved after every change. */
export function useSavedLineup(eventId: string, initial: Lineup) {
  const [lineup, setLineup] = useState(initial)
  const [state, setState] = useState<SaveState>('saved')
  const latest = useRef(initial)
  const sending = useRef(false)

  // One request at a time, so that an older change can't arrive last and undo a newer one.
  const save = useCallback(async () => {
    if (sending.current) return
    sending.current = true
    setState('saving')
    let sent: Lineup
    let result: SaveState
    do {
      sent = latest.current
      result = await send(eventId, sent)
    } while (sent !== latest.current)
    sending.current = false
    setState(result)
  }, [eventId])

  const change = useCallback(
    (next: Lineup) => {
      if (next === latest.current) return
      latest.current = next
      setLineup(next)
      void save()
    },
    [save],
  )

  useUnsavedChanges(state !== 'saved')

  return { lineup, change, state, retry: save }
}
