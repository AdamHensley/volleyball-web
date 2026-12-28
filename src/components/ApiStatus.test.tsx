import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiStatus } from './ApiStatus'

function mockFetch(response: Response | Error) {
  const fn = vi.fn(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  )
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('ApiStatus', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows the version of the site when the API is up', async () => {
    mockFetch(
      new Response(JSON.stringify({ service: 'volleyball-api', version: '0.1.0', status: 'UP' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    render(<ApiStatus />)

    expect(await screen.findByRole('status')).toHaveTextContent(`Version ${__APP_VERSION__} · API UP`)
  })

  it('shows an error when the API cannot be reached', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    render(<ApiStatus />)

    expect(await screen.findByRole('status')).toHaveTextContent('API unreachable')
  })

  it('shows an error when the API returns a server error', async () => {
    mockFetch(new Response('boom', { status: 500 }))

    render(<ApiStatus />)

    expect(await screen.findByRole('status')).toHaveTextContent('API unreachable')
  })
})
