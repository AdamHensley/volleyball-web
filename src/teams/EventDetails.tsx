import { useState } from 'react'
import { api } from '../api/client'
import type { Competition } from '../events/describe'
import { EventForm } from '../events/EventForm'
import type { CompetitionRequest } from '../events/options'

type Props = { event: Competition; onChange: (event: Competition) => void }

/** Changes an event's name, date, format and division on its own page. */
export function EventDetails({ event, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function show(next: boolean) {
    setOpen(next)
    setError(null)
  }

  async function save(body: CompetitionRequest) {
    const { data, response } = await api
      .PUT('/api/v1/competitions/{id}', { params: { path: { id: event.id } }, body })
      .catch(() => ({ data: undefined, response: undefined }))
    if (data) {
      onChange(data)
      show(false)
      return true
    }
    if (response?.status === 401) setError('Your sign-in has expired. Sign out and in again.')
    else if (response?.status === 403) setError('You’re no longer a director. Reload the page to ask again.')
    else setError('Could not save the event. Please try again.')
    return false
  }

  if (!open) {
    return (
      <button type="button" className="button event-details__open" onClick={() => show(true)}>
        Edit event details
      </button>
    )
  }
  return (
    <div className="editable-list event-details">
      <EventForm item={event} submitLabel="Save" onSave={save} onCancel={() => show(false)} />
      {error && (
        <p className="editable-list__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
