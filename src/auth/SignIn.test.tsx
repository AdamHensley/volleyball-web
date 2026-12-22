import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SignIn } from './SignIn'
import { endSession, startSession } from './session'

const HOUR = 60 * 60 * 1000

function tokenFor(name: string, expiresInMs = HOUR) {
  const payload = btoa(JSON.stringify({ name, exp: Math.floor((Date.now() + expiresInMs) / 1000) }))
  return `header.${payload}.signature`
}

/** Stands in for Google's script: runs onload as soon as the page adds the script tag. */
const google = {
  initialize: vi.fn(),
  renderButton: vi.fn((parent: HTMLElement) => {
    parent.innerHTML = '<button>Sign in with Google</button>'
  }),
  prompt: vi.fn(),
  disableAutoSelect: vi.fn(),
}

const fetchMock = vi.fn<(request: Request) => Promise<Response>>()

const me = (name: string) => Response.json({ id: '1', name, email: 'sam@example.com' })

describe('SignIn', () => {
  beforeEach(() => {
    vi.stubGlobal('google', { accounts: { id: google } })
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(document.head, 'append').mockImplementation((script) => {
      queueMicrotask(() => (script as HTMLScriptElement).onload?.(new Event('load')))
    })
  })

  afterEach(() => {
    act(() => endSession())
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.clearAllMocks()
    fetchMock.mockReset()
  })

  it('shows nothing without a client ID', () => {
    const { container } = render(<SignIn clientId="" />)

    expect(container).toBeEmptyDOMElement()
  })

  it('signs in with Google, then shows who the API says it is', async () => {
    fetchMock.mockResolvedValue(me('Sam Rivera'))
    render(<SignIn clientId="client" />)
    await screen.findByRole('button', { name: 'Sign in with Google' })

    const token = tokenFor('Sam Rivera')
    const { callback } = google.initialize.mock.calls[0][0]
    act(() => callback({ credential: token }))

    expect(await screen.findByText('Signed in as Sam Rivera')).toBeInTheDocument()
    expect(fetchMock.mock.calls[0][0].headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('signs out', async () => {
    fetchMock.mockResolvedValue(me('Sam Rivera'))
    startSession(tokenFor('Sam Rivera'))
    render(<SignIn clientId="client" />)

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument()
    expect(google.disableAutoSelect).toHaveBeenCalled()
    expect(sessionStorage).toHaveLength(0)
  })

  it('goes back to the button when the API refuses the token', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    startSession(tokenFor('Sam Rivera'))
    render(<SignIn clientId="client" />)

    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument()
  })

  it('stays signed in when the API is down', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    startSession(tokenFor('Sam Rivera'))
    render(<SignIn clientId="client" />)

    expect(await screen.findByText('Signed in, but the API could not be reached')).toBeInTheDocument()
  })

  it('asks Google for a new token before the hour is up, and ends the session if none comes', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValue(me('Sam Rivera'))
    startSession(tokenFor('Sam Rivera'))
    render(<SignIn clientId="client" />)

    await act(() => vi.advanceTimersByTimeAsync(HOUR - 6 * 60 * 1000))
    expect(google.prompt).not.toHaveBeenCalled()

    await act(() => vi.advanceTimersByTimeAsync(2 * 60 * 1000))
    expect(google.prompt).toHaveBeenCalledOnce()

    await act(() => vi.advanceTimersByTimeAsync(5 * 60 * 1000))
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
  })
})
