import { useEffect, useId, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { useAccount } from '../auth/useAccount'
import { useLoading } from '../navigation/useNavigation'

type Person = components['schemas']['DirectorAccount']
type Answer = { response: Response }

const nameOf = (person: Person) => person.name ?? 'Unnamed director'

function detailsOf({ name, email, status, since, accountId }: Person) {
  const date = new Date(since).toLocaleDateString(undefined, { dateStyle: 'medium' })
  const when = status === 'APPROVED' ? `Director since ${date}` : `Asked ${date}`
  if (!name) return `Had players or events before directors needed approval. Account ID ${accountId}`
  // Someone who signed in with an emailed link has their address as their name.
  return email && email !== name ? `${email} · ${when}` : when
}

/** Everyone from the API, or undefined if they couldn't be loaded. */
async function fetchPeople(): Promise<Person[] | undefined> {
  const { data } = await api.GET('/api/v1/admin/directors').catch(() => ({ data: undefined }))
  return data
}

/** Where an admin approves, declines and removes directors. */
export function Directors() {
  const { account } = useAccount()
  if (typeof account === 'string') return null
  if (!account.admin) return <p role="alert">Only an admin can open this page.</p>
  return <People ownId={account.id} />
}

function People({ ownId }: { ownId: string }) {
  const [people, setPeople] = useState<Person[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)

  function show(latest: Person[] | undefined) {
    if (latest) setPeople(latest)
    setError(latest ? null : 'Could not load the directors.')
  }

  useEffect(() => void fetchPeople().then(show), [])
  useLoading(!people && !error)

  async function change(what: string, send: () => Promise<Answer>) {
    setBusy(true)
    const response = await send().then(
      (answer) => answer.response,
      () => null,
    )
    // A 404 means it was already decided, perhaps on another device. The new list shows how.
    if (response?.ok || response?.status === 404) {
      setRemoving(null)
      show(await fetchPeople())
    } else {
      setError(
        response?.status === 401
          ? 'Your sign-in has expired. Sign out and in again.'
          : `Could not ${what}. Please try again.`,
      )
    }
    setBusy(false)
  }

  const params = ({ accountId }: Person) => ({ params: { path: { accountId } } })
  const approve = (person: Person) =>
    change(`approve ${nameOf(person)}`, () =>
      api.POST('/api/v1/admin/directors/{accountId}/approve', params(person)),
    )
  const decline = (person: Person) =>
    change(`decline ${nameOf(person)}`, () =>
      api.POST('/api/v1/admin/directors/{accountId}/decline', params(person)),
    )
  const remove = (person: Person) =>
    change(`remove ${nameOf(person)}`, () => api.DELETE('/api/v1/admin/directors/{accountId}', params(person)))

  function button(verb: string, person: Person, onClick: () => void, label = `${verb} ${nameOf(person)}`) {
    return (
      <button
        type="button"
        className={verb === 'Remove' || verb === 'Yes, remove' ? 'button button--remove' : 'button'}
        disabled={busy}
        aria-label={label}
        onClick={onClick}
      >
        {verb}
      </button>
    )
  }

  // An admin is always a director, so removing themselves would do nothing.
  const withStatus = (status: Person['status']) =>
    (people ?? []).filter((person) => person.status === status && person.accountId !== ownId)
  const declined = withStatus('DECLINED')

  return (
    <>
      {error && (
        <div className="editable-list">
          <p className="editable-list__error" role="alert">
            {error}
          </p>
          {!people && (
            <button type="button" className="button" onClick={async () => show(await fetchPeople())}>
              Try again
            </button>
          )}
        </div>
      )}
      {people && (
        <>
          <Group heading="Waiting for approval" emptyText="No requests are waiting." people={withStatus('WAITING')}>
            {(person) => (
              <>
                {button('Approve', person, () => approve(person))}
                {button('Decline', person, () => decline(person))}
              </>
            )}
          </Group>
          <Group heading="Directors" emptyText="No directors besides you." people={withStatus('APPROVED')}>
            {(person) =>
              removing === person.accountId ? (
                <>
                  <p>They won’t be able to run events, but nothing they made is deleted.</p>
                  {button('Yes, remove', person, () => remove(person), `Confirm removing ${nameOf(person)}`)}
                  {button('Keep', person, () => setRemoving(null))}
                </>
              ) : (
                button('Remove', person, () => setRemoving(person.accountId))
              )
            }
          </Group>
          {declined.length > 0 && (
            <Group heading="Declined" people={declined}>
              {(person) => button('Approve', person, () => approve(person))}
            </Group>
          )}
        </>
      )}
    </>
  )
}

type GroupProps = {
  heading: string
  emptyText?: string
  people: Person[]
  /** The buttons for one person. */
  children: (person: Person) => ReactNode
}

function Group({ heading, emptyText, people, children }: GroupProps) {
  const headingId = useId()
  return (
    <section className="editable-list" aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      {people.length === 0 && <p>{emptyText}</p>}
      <ul className="editable-list__items">
        {people.map((person) => (
          <li key={person.accountId}>
            <span className="editable-list__name">
              {nameOf(person)}
              <span className="editable-list__details">{detailsOf(person)}</span>
            </span>
            <div className="editable-list__actions">{children(person)}</div>
          </li>
        ))}
      </ul>
    </section>
  )
}
