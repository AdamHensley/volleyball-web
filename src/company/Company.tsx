import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { DirectorsOnly } from '../auth/DirectorsOnly'
import { useAccount } from '../auth/useAccount'

/** Where a director names the company they run events as. */
export function Company() {
  return (
    <DirectorsOnly>
      <CompanyName />
    </DirectorsOnly>
  )
}

function CompanyName() {
  const { account, setAccount } = useAccount()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const name = typeof account === 'string' ? undefined : account.companyName

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = { name: String(new FormData(event.currentTarget).get('company')).trim() }
    setSaving(true)
    const { data, response } = await api
      .PUT('/api/v1/me/company', { body })
      .catch(() => ({ data: undefined, response: undefined }))
    setSaving(false)
    if (data) {
      setAccount(data)
      close()
    } else if (response?.status === 401) setError('Your sign-in has expired. Sign out and in again.')
    else if (response?.status === 403) setError('You’re no longer a director. Reload the page to ask again.')
    else setError('Could not save the company name. Please try again.')
  }

  function close() {
    setEditing(false)
    setError(null)
  }

  return (
    <section className="company" aria-labelledby="company-heading">
      <h2 id="company-heading">Your company</h2>
      {editing ? (
        <form className="item-form" onSubmit={submit}>
          <label className="item-form__wide">
            Company name
            <input
              name="company"
              autoComplete="organization"
              maxLength={80}
              defaultValue={name}
              autoFocus
              aria-describedby="company-hint"
            />
          </label>
          <p id="company-hint" className="item-form__wide company__hint">
            Anyone who opens one of your events with its code sees this name. Leave it empty to show none.
          </p>
          {error && (
            <p className="item-form__wide company__error" role="alert">
              {error}
            </p>
          )}
          <div className="item-form__wide item-form__buttons">
            <button type="submit" className="button" disabled={saving}>
              Save
            </button>
            <button type="button" className="button" disabled={saving} onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="company__row">
          <span className="company__name">{name ?? 'Name the company or club you run events as.'}</span>
          <button type="button" className="button" onClick={() => setEditing(true)}>
            {name ? 'Edit company name' : 'Add company name'}
          </button>
        </div>
      )}
    </section>
  )
}
