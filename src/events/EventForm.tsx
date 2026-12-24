import { useRef, useState, type FormEvent } from 'react'
import type { components } from '../api/schema'
import type { FormProps } from '../components/EditableList'
import { coedMixes, DIVISIONS, FORMATS, mixLabel, type CompetitionRequest, type Division, type Format } from './options'

type Props = FormProps<components['schemas']['Competition'], CompetitionRequest>

/** Fields for one event. The limits match the API's, so the browser explains most mistakes. */
export function EventForm({ item: event, submitLabel, onSave, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [format, setFormat] = useState<Format | ''>(event?.format ?? '')
  const [division, setDivision] = useState<Division | ''>(event?.division ?? '')
  const nameInput = useRef<HTMLInputElement>(null)

  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault()
    if (!format || !division) return
    const form = submission.currentTarget
    const fields = new FormData(form)
    const men = Number(fields.get('men'))
    setSaving(true)
    const saved = await onSave({
      type: event?.type ?? 'TOURNAMENT',
      name: String(fields.get('name')).trim(),
      startsOn: String(fields.get('startsOn')),
      format,
      division,
      ...(division === 'COED' && { coedMix: { men, women: FORMATS[format].teamSize - men } }),
    })
    setSaving(false)
    // Ready for the next event.
    if (saved && !event) {
      form.reset()
      setFormat('')
      setDivision('')
      nameInput.current?.focus()
    }
  }

  return (
    <form className="item-form" onSubmit={submit}>
      <label className="item-form__wide">
        Event name
        <input
          ref={nameInput}
          name="name"
          autoComplete="off"
          required
          maxLength={80}
          pattern=".*\S.*"
          title="Enter a name"
          defaultValue={event?.name}
          autoFocus={event !== undefined}
        />
      </label>
      <label className="item-form__wide">
        Date
        <input name="startsOn" type="date" required max="9999-12-31" defaultValue={event?.startsOn} />
      </label>
      <label>
        Format
        <select required value={format} onChange={(change) => setFormat(change.target.value as Format)}>
          <option value="" disabled>
            Choose
          </option>
          {Object.entries(FORMATS).map(([value, { name }]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Division
        <select required value={division} onChange={(change) => setDivision(change.target.value as Division)}>
          <option value="" disabled>
            Choose
          </option>
          {Object.entries(DIVISIONS).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {format && division === 'COED' && (
        <label className="item-form__wide">
          Each team has
          {/* The key goes back to half and half when the format changes. */}
          <select
            key={format}
            name="men"
            defaultValue={
              event?.coedMix && event.format === format ? event.coedMix.men : FORMATS[format].teamSize / 2
            }
          >
            {coedMixes(format).map((mix) => (
              <option key={mix.men} value={mix.men}>
                {mixLabel(mix)}
              </option>
            ))}
          </select>
        </label>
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
