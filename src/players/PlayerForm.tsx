import { useRef, useState, type FormEvent } from 'react'
import type { components } from '../api/schema'
import { SKILL_LEVELS } from './skillLevels'

export type PlayerRequest = components['schemas']['PlayerRequest']

type Props = {
  /** Fills in the fields when changing an existing player. */
  player?: PlayerRequest
  submitLabel: string
  /** Resolves to whether the player was saved. */
  onSave: (player: PlayerRequest) => Promise<boolean>
  onCancel?: () => void
}

/** Fields for one player. The limits match the API's, so the browser explains most mistakes. */
export function PlayerForm({ player, submitLabel, onSave, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setSaving(true)
    const saved = await onSave({
      name: String(fields.get('name')).trim(),
      gender: fields.get('gender') as PlayerRequest['gender'],
      skillLevel: fields.get('skillLevel') as PlayerRequest['skillLevel'],
    })
    setSaving(false)
    // Ready for the next player.
    if (saved && !player) {
      form.reset()
      nameInput.current?.focus()
    }
  }

  return (
    <form className="player-form" onSubmit={submit}>
      <label className="player-form__wide">
        Name
        <input
          ref={nameInput}
          name="name"
          autoComplete="off"
          required
          maxLength={80}
          pattern=".*\S.*"
          title="Enter a name"
          defaultValue={player?.name}
          autoFocus={player !== undefined}
        />
      </label>
      <label>
        Gender
        <select name="gender" required defaultValue={player?.gender ?? ''}>
          <option value="" disabled>
            Choose
          </option>
          <option value="WOMAN">Woman</option>
          <option value="MAN">Man</option>
        </select>
      </label>
      <label>
        Skill level
        <select name="skillLevel" required defaultValue={player?.skillLevel ?? ''}>
          <option value="" disabled>
            Choose
          </option>
          {Object.entries(SKILL_LEVELS).map(([level, name]) => (
            <option key={level} value={level}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="player-form__wide player-form__buttons">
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
