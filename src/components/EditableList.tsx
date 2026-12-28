import { useEffect, useId, useState, type ReactNode } from 'react'
import { useLoading } from '../navigation/useNavigation'
import { Paged } from './Paged'

type Item = { id: string; name: string }

export type FormProps<T, Request> = {
  /** Fills in the fields when changing an existing item. */
  item?: T
  submitLabel: string
  /** Resolves to whether the item was saved. */
  onSave: (request: Request) => Promise<boolean>
  onCancel?: () => void
}

/** Part of a list, with its own heading. */
export type Section<T> = {
  heading?: string
  /** Shown next to the heading, such as a link. */
  aside?: ReactNode
  items: T[]
  emptyText: string
  /** What the items are, to show them ten at a time. Without it, they all show. */
  pagesOf?: string
}

type Props<T extends Item, Request> = {
  heading: string
  /** What one item is called, such as "player". */
  noun: string
  addLabel?: string
  /** A button that opens the form for a new item in place of the list. Without it, the form is always above the list. */
  newLabel?: string
  emptyText?: string
  /** Splits or filters the list. Without it, everything is in one. */
  sections?: (items: T[]) => Section<T>[]
  /** Something to know about the whole list, shown under its heading. */
  note?: string
  load: () => Promise<{ data?: T[] }>
  /** Without it, there is no form for a new item. */
  add?: (body: Request) => Promise<{ response: Response }>
  save: (id: string, body: Request) => Promise<{ response: Response }>
  remove: (id: string) => Promise<{ response: Response }>
  details: (item: T) => ReactNode
  /** Makes the names stand out from their details. */
  boldNames?: boolean
  /** Shown before the name. */
  picture?: (item: T) => ReactNode
  /** What the Share button opens. Items without anything to share have no button. */
  share?: (item: T) => ReactNode
  /** A page about the item, linked next to its buttons. */
  link?: { label: string; href: (item: T) => string }
  form: (props: FormProps<T, Request>) => ReactNode
}

/** The list from the API, or undefined if it couldn't be loaded. */
async function fetchItems<T>(load: () => Promise<{ data?: T[] }>): Promise<T[] | undefined> {
  const { data } = await load().catch(() => ({ data: undefined }))
  return data
}

/** An organizer's list of something, with a form to add to it and buttons to edit and remove each item. */
export function EditableList<T extends Item, Request>(props: Props<T, Request>) {
  const { heading, noun, addLabel = '', newLabel, emptyText = '', note } = props
  const { load, add, save, remove, details, boldNames, picture, share, link, form } = props
  const { sections = (all: T[]): Section<T>[] => [{ items: all, emptyText }] } = props
  const headingId = useId()
  const [items, setItems] = useState<T[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<{ id: string; action: 'edit' | 'remove' | 'share' } | null>(null)
  // Null until the form for a new item is opened the first time.
  const [adding, setAdding] = useState<boolean | null>(null)

  function show(latest: T[] | undefined) {
    if (latest) setItems(latest)
    setError(latest ? null : `Could not load your ${noun}s.`)
  }

  // Only once: after that, the list changes when the organizer changes it.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void fetchItems(load).then(show), [])
  useLoading(items === null && !error)

  async function change(verb: string, send: () => Promise<{ response: Response }>, alsoFine?: number) {
    const response = await send().then(
      (result) => result.response,
      () => null,
    )
    if (!response?.ok && response?.status !== alsoFine) {
      if (response?.status === 401) setError('Your sign-in has expired. Sign out and in again.')
      else if (response?.status === 403) setError('You’re no longer a director. Reload the page to ask again.')
      else setError(`Could not ${verb} the ${noun}. Please try again.`)
      return false
    }
    setOpen(null)
    show(await fetchItems(load))
    return true
  }

  const errorMessage = error && (
    <p className="editable-list__error" role="alert">
      {error}
    </p>
  )

  const rows = (shown: T[]) => (
    <ul className="editable-list__items">
      {shown.map((item) => {
        const action = open?.id === item.id ? open.action : null
        if (action === 'edit') {
          return (
            <li key={item.id}>
              {form({
                item,
                submitLabel: 'Save',
                onCancel: () => setOpen(null),
                onSave: (body) => change('save', () => save(item.id, body)),
              })}
            </li>
          )
        }
        const shared = share?.(item)
        return (
          <li key={item.id}>
            {picture?.(item)}
            <span className="editable-list__name">
              {boldNames ? <strong className="editable-list__title">{item.name}</strong> : item.name}
              <span className="editable-list__details">{details(item)}</span>
            </span>
            {action === 'remove' ? (
              <div className="editable-list__actions">
                <button
                  type="button"
                  className="button button--remove"
                  autoFocus
                  aria-label={`Confirm removing ${item.name}`}
                  // A 404 means it was already removed, perhaps on another device.
                  onClick={() => change('remove', () => remove(item.id), 404)}
                >
                  Yes, remove
                </button>
                <button type="button" className="button" onClick={() => setOpen(null)}>
                  Keep
                </button>
              </div>
            ) : (
              <div className="editable-list__actions">
                {link && (
                  <a className="button" href={link.href(item)} aria-label={`${link.label} for ${item.name}`}>
                    {link.label}
                  </a>
                )}
                {shared && (
                  <button
                    type="button"
                    className="button"
                    aria-label={`Share ${item.name}`}
                    aria-expanded={action === 'share'}
                    onClick={() => setOpen(action === 'share' ? null : { id: item.id, action: 'share' })}
                  >
                    Share
                  </button>
                )}
                <button
                  type="button"
                  className="button"
                  aria-label={`Edit ${item.name}`}
                  onClick={() => setOpen({ id: item.id, action: 'edit' })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="button button--remove"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => setOpen({ id: item.id, action: 'remove' })}
                >
                  Remove
                </button>
              </div>
            )}
            {action === 'share' && shared}
          </li>
        )
      })}
    </ul>
  )

  if (add && newLabel && adding) {
    return (
      <section className="editable-list" aria-labelledby={headingId}>
        <h2 id={headingId}>{newLabel}</h2>
        {form({
          submitLabel: addLabel,
          onCancel: () => {
            setError(null)
            setAdding(false)
          },
          onSave: async (body) => {
            const added = await change('add', () => add(body))
            if (added) setAdding(false)
            return added
          },
        })}
        {errorMessage}
      </section>
    )
  }

  return (
    <section className="editable-list" aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      {note && <p>{note}</p>}
      {add && newLabel && (
        <button
          type="button"
          className="button"
          // Once the form closes, its buttons are gone, so keyboards continue from here.
          autoFocus={adding === false}
          onClick={() => {
            setOpen(null)
            setAdding(true)
          }}
        >
          {newLabel}
        </button>
      )}
      {add && !newLabel && form({ submitLabel: addLabel, onSave: (body) => change('add', () => add(body)) })}
      {errorMessage}
      {items === null && error && (
        <button type="button" className="button" onClick={async () => show(await fetchItems(load))}>
          Try again
        </button>
      )}
      {items !== null &&
        sections(items).map(({ heading: title, aside, items: part, emptyText: none, pagesOf }, index) => (
          <div key={index}>
            {title && (
              <div className="section-heading">
                <h3>{title}</h3>
                {aside}
              </div>
            )}
            {part.length === 0 && <p>{none}</p>}
            {part.length > 0 && pagesOf && (
              <Paged items={part} label={pagesOf}>
                {rows}
              </Paged>
            )}
            {part.length > 0 && !pagesOf && rows(part)}
          </div>
        ))}
    </section>
  )
}
