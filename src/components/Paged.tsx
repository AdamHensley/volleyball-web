import { useState, type ReactNode } from 'react'

const PAGE_SIZE = 10

type Props<T> = {
  items: T[]
  /** What the pages are of, such as "past events". */
  label: string
  children: (shown: T[]) => ReactNode
}

/** Shows a list ten items at a time, with buttons to the pages before and after. */
export function Paged<T>({ items, label, children }: Props<T>) {
  const [chosen, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  // The last page goes away when its only item is removed.
  const page = Math.min(chosen, pages)
  return (
    <>
      {children(items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE))}
      {pages > 1 && (
        <nav className="pagination" aria-label={`Pages of ${label}`}>
          <button type="button" className="button" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span role="status">
            Page {page} of {pages}
          </span>
          <button type="button" className="button" disabled={page === pages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </>
  )
}
