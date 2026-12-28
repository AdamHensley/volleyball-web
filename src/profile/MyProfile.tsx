import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAccount } from '../auth/useAccount'
import { describePlayer } from '../players/describePlayer'
import { MyEvents } from './MyEvents'
import { Photo } from './Photo'
import { ProfileForm, type PhotoChange, type Profile, type ProfileRequest } from './ProfileForm'

/** The signed-in person as a player. Everyone can have a profile, directors too. */
export function MyProfile() {
  const { account } = useAccount()
  // The key drops one person's profile when another signs in.
  return typeof account === 'string' ? null : <OwnProfile key={account.id} />
}

async function fetchProfile(): Promise<Profile | 'none' | 'failed'> {
  try {
    const { data, response } = await api.GET('/api/v1/me/profile')
    return data ?? (response.status === 404 ? 'none' : 'failed')
  } catch {
    return 'failed'
  }
}

const statusOf = (send: Promise<{ response: Response }>) =>
  send.then(
    ({ response }) => response.status,
    () => null,
  )

function sendPhoto(photo: Blob | null) {
  if (!photo) return statusOf(api.DELETE('/api/v1/me/profile/photo'))
  return statusOf(
    api.PUT('/api/v1/me/profile/photo', {
      // The generated type for a file is a string.
      body: photo as unknown as string,
      bodySerializer: (body) => body,
      headers: { 'Content-Type': 'image/jpeg' },
    }),
  )
}

const problem = (status: number | null, otherwise: string) =>
  status === 401 ? 'Your sign-in has expired. Sign out and in again.' : otherwise

function OwnProfile() {
  const [profile, setProfile] = useState<Profile | 'none' | 'failed' | 'loading'>('loading')
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => fetchProfile().then(setProfile), [])
  useEffect(() => void load(), [load])

  function show(next: typeof open) {
    setOpen(next)
    setError(null)
  }

  async function save(request: ProfileRequest, photo: PhotoChange) {
    const status = await statusOf(api.PUT('/api/v1/me/profile', { body: request }))
    if (status !== 200) return setError(problem(status, 'Could not save your profile. Please try again.'))
    const photoStatus = photo === undefined ? 200 : await sendPhoto(photo)
    const photoSaved = photoStatus === 200 || photoStatus === 204
    await load()
    if (photoSaved) show(null)
    else setError(problem(photoStatus, 'Your details are saved, but the photo isn’t. Please try again.'))
  }

  async function remove() {
    const status = await statusOf(api.DELETE('/api/v1/me/profile'))
    // A 404 means it was already deleted, perhaps on another device.
    if (status !== 204 && status !== 404) {
      return setError(problem(status, 'Could not delete your profile. Please try again.'))
    }
    setProfile('none')
    show(null)
  }

  const saved = typeof profile === 'string' ? null : profile
  return (
    <>
      <section className="profile" aria-labelledby="profile-heading">
        <h2 id="profile-heading">Your player profile</h2>
        {profile === 'loading' && <p>Loading your profile…</p>}
        {profile === 'failed' && (
          <>
            <p role="alert">Could not load your profile.</p>
            <button type="button" className="button" onClick={load}>
              Try again
            </button>
          </>
        )}
        {error && (
          <p className="profile__error" role="alert">
            {error}
          </p>
        )}
        {open === 'edit' && <ProfileForm profile={saved} onSave={save} onCancel={() => show(null)} />}
        {profile === 'none' && open === null && (
          <>
            <p>Do you play? Create a profile, so that directors can find you and add you to their teams.</p>
            <button type="button" className="button" onClick={() => show('edit')}>
              Create a player profile
            </button>
          </>
        )}
        {saved && open !== 'edit' && (
          <>
            <div className="profile__summary">
              <Photo name={saved.name} photoId={saved.photoId} own />
              <span className="profile__name">
                {saved.name}
                <span className="editable-list__details">{describePlayer(saved)}</span>
              </span>
            </div>
            <p className="profile__hint">
              {saved.searchable
                ? 'Directors can find you and add you to their teams.'
                : 'Directors can’t find you. Edit your profile to change that.'}
            </p>
            {open === 'delete' ? (
              <>
                <p>
                  Delete your profile and photo? You’ll no longer see your events here. Directors who already added you
                  keep your name, gender and skill level until they remove you.
                </p>
                <div className="item-form__buttons">
                  <button type="button" className="button" autoFocus onClick={remove}>
                    Yes, delete it
                  </button>
                  <button type="button" className="button" onClick={() => show(null)}>
                    Keep
                  </button>
                </div>
              </>
            ) : (
              <div className="item-form__buttons">
                <button type="button" className="button" onClick={() => show('edit')}>
                  Edit profile
                </button>
                <button type="button" className="button" onClick={() => show('delete')}>
                  Delete profile
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {saved && <MyEvents />}
    </>
  )
}
