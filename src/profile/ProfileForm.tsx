import { useState, type ChangeEvent, type FormEvent } from 'react'
import type { components } from '../api/schema'
import { SKILL_LEVELS } from '../players/skillLevels'
import { Photo, PhotoCircle } from './Photo'
import { shrinkPhoto } from './shrinkPhoto'
import { STATES } from './states'

export type Profile = components['schemas']['Profile']
export type ProfileRequest = components['schemas']['ProfileRequest']
/** A new photo, null to remove the old one, or undefined to leave it. */
export type PhotoChange = Blob | null | undefined

type Props = {
  /** Fills in the fields when changing an existing profile. */
  profile: Profile | null
  onSave: (profile: ProfileRequest, photo: PhotoChange) => Promise<void>
  onCancel: () => void
}

/** What a player says about themselves. The limits match the API's, so the browser explains most mistakes. */
export function ProfileForm({ profile, onSave, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [photo, setPhoto] = useState<PhotoChange>()
  const [photoError, setPhotoError] = useState(false)
  const name = profile?.name ?? ''
  const hasPhoto = photo === undefined ? profile?.photoId !== undefined : photo !== null

  async function choosePhoto({ currentTarget: input }: ChangeEvent<HTMLInputElement>) {
    const file = input.files?.[0]
    if (!file) return
    try {
      setPhoto(await shrinkPhoto(file))
      setPhotoError(false)
    } catch {
      setPhotoError(true)
    }
    // Lets the same file be chosen again.
    input.value = ''
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const text = (field: string) => String(fields.get(field)).trim()
    setSaving(true)
    await onSave(
      {
        firstName: text('firstName'),
        lastName: text('lastName'),
        nickname: text('nickname') || undefined,
        city: text('city'),
        state: text('state') as ProfileRequest['state'],
        gender: text('gender') as ProfileRequest['gender'],
        skillLevel: text('skillLevel') as ProfileRequest['skillLevel'],
        searchable: fields.has('searchable'),
      },
      photo,
    )
    setSaving(false)
  }

  const required = { required: true, pattern: '.*\\S.*', title: 'Fill this in' }
  return (
    <form className="item-form" onSubmit={submit}>
      <label>
        First name
        <input
          name="firstName"
          autoComplete="given-name"
          maxLength={30}
          defaultValue={profile?.firstName}
          autoFocus
          {...required}
        />
      </label>
      <label>
        Last name
        <input name="lastName" autoComplete="family-name" maxLength={30} defaultValue={profile?.lastName} {...required} />
      </label>
      <label className="item-form__wide">
        Nickname (optional)
        <input name="nickname" autoComplete="nickname" maxLength={15} defaultValue={profile?.nickname} />
      </label>
      <label>
        City
        <input name="city" autoComplete="address-level2" maxLength={60} defaultValue={profile?.city} {...required} />
      </label>
      <label>
        State
        <select name="state" autoComplete="address-level1" required defaultValue={profile?.state ?? ''}>
          <option value="" disabled>
            Choose
          </option>
          {Object.entries(STATES).map(([code, state]) => (
            <option key={code} value={code}>
              {state}
            </option>
          ))}
        </select>
      </label>
      <label>
        Gender
        <select name="gender" required defaultValue={profile?.gender ?? ''}>
          <option value="" disabled>
            Choose
          </option>
          <option value="WOMAN">Woman</option>
          <option value="MAN">Man</option>
        </select>
      </label>
      <label>
        Skill level
        <select name="skillLevel" required defaultValue={profile?.skillLevel ?? ''}>
          <option value="" disabled>
            Choose
          </option>
          {Object.entries(SKILL_LEVELS).map(([level, label]) => (
            <option key={level} value={level}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="item-form__wide profile__photo">
        {photo === undefined ? (
          <Photo name={name} photoId={profile?.photoId} own />
        ) : (
          <PhotoCircle name={name} photo={photo} />
        )}
        <label className="profile__file">
          Photo (optional)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
        </label>
        {hasPhoto && (
          <button type="button" className="button button--remove" onClick={() => setPhoto(null)}>
            Remove photo
          </button>
        )}
      </div>
      {photoError && (
        <p className="item-form__wide profile__error" role="alert">
          Could not open that photo. Choose a JPEG, PNG or WebP file.
        </p>
      )}
      <label className="item-form__wide profile__check">
        <input type="checkbox" name="searchable" defaultChecked={profile?.searchable ?? true} />
        <span>
          Let directors find me. Approved directors can search for your name and see your photo, city, state, gender and
          skill level, but not your email address.
        </span>
      </label>
      {!profile && (
        <label className="item-form__wide profile__check">
          <input type="checkbox" required />
          <span>I’m 13 or older.</span>
        </label>
      )}
      <p className="item-form__wide profile__hint">
        When a director puts you on a team, people with the event’s code can see your name and nickname.
      </p>
      <div className="item-form__wide item-form__buttons">
        <button type="submit" className="button" disabled={saving}>
          {profile ? 'Save profile' : 'Create profile'}
        </button>
        <button type="button" className="button" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
