import { useState, type FormEvent } from 'react'
import type { components } from '../api/schema'
import type { FormProps } from '../components/EditableList'
import { Select } from '../components/Select'
import { coedMixes, DIVISIONS, FORMATS, mixLabel, type CompetitionRequest, type Division, type Format } from './options'

type Props = FormProps<components['schemas']['Competition'], CompetitionRequest>

const FORMAT_OPTIONS = Object.entries(FORMATS).map(([value, { name }]): [Format, string] => [value as Format, name])
const DIVISION_OPTIONS = Object.entries(DIVISIONS) as [Division, string][]

/** Fields for one event. The limits match the API's, so the browser explains most mistakes. */
export function EventForm({ item: event, submitLabel, onSave, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [format, setFormat] = useState<Format | ''>(event?.format ?? '')
  // A new time is on this device's clock. A saved one stays on the clock where the event is.
  const timeZone = event?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const [division, setDivision] = useState<Division | ''>(event?.division ?? '')

  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault()
    if (!format || !division) return
    const fields = new FormData(submission.currentTarget)
    const startTime = String(fields.get('startTime'))
    const men = Number(fields.get('men'))
    setSaving(true)
    await onSave({
      type: event?.type ?? 'TOURNAMENT',
      name: String(fields.get('name')).trim(),
      startsOn: String(fields.get('startsOn')),
      ...(startTime && { startTime, timeZone }),
      format,
      division,
      ...(division === 'COED' && { coedMix: { men, women: FORMATS[format].teamSize - men } }),
    })
    setSaving(false)
  }

  return (
    <form className="item-form" onSubmit={submit}>
      <label className="item-form__wide">
        Event name
        <input
          name="name"
          autoComplete="off"
          required
          maxLength={80}
          pattern=".*\S.*"
          title="Enter a name"
          defaultValue={event?.name}
          autoFocus
        />
      </label>
      <label>
        Date
        <input name="startsOn" type="date" required max="9999-12-31" defaultValue={event?.startsOn} />
      </label>
      <label>
        Start time
        <input
          name="startTime"
          type="time"
          // Events made before there were start times can still be changed without one.
          required={!event || !!event.startTime}
          // The API adds seconds, which the field would show.
          defaultValue={event?.startTime?.slice(0, 5)}
        />
      </label>
      <p className="item-form__wide item-form__hint">Time zone: {timeZone.replaceAll('_', ' ')}</p>
      <Select label="Format" options={FORMAT_OPTIONS} defaultValue={event?.format} onChange={setFormat} />
      <Select label="Division" options={DIVISION_OPTIONS} defaultValue={event?.division} onChange={setDivision} />
      {format && division === 'COED' && (
        // The key goes back to half and half when the format changes.
        <Select
          key={format}
          className="item-form__wide"
          label="Each team has"
          name="men"
          options={coedMixes(format).map((mix) => [String(mix.men), mixLabel(mix)])}
          defaultValue={String(
            event?.coedMix && event.format === format ? event.coedMix.men : FORMATS[format].teamSize / 2,
          )}
        />
      )}
      <div className="item-form__wide item-form__buttons">
        <button type="submit" className="button" disabled={saving}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="button" disabled={saving} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
