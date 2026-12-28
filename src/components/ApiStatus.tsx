import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'

type Status = components['schemas']['StatusResponse']

type State =
  | { kind: 'loading' }
  | { kind: 'ok'; status: Status }
  | { kind: 'error' }

export function ApiStatus() {
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let cancelled = false
    api
      .GET('/api/v1/status')
      .then(({ data }) => {
        if (cancelled) return
        setState(data ? { kind: 'ok', status: data } : { kind: 'error' })
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (state.kind === 'loading') {
    return <p className="api-status">Checking API…</p>
  }
  if (state.kind === 'error') {
    return (
      <p className="api-status api-status--down" role="status">
        API unreachable
      </p>
    )
  }
  return (
    <p className="api-status api-status--up" role="status">
      Version {__APP_VERSION__} · API {state.status.status}
    </p>
  )
}
