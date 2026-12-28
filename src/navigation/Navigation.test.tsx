import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const event = {
  id: 'sunset-id', type: 'TOURNAMENT', name: 'Sunset', startsOn: '2027-05-01', format: 'TWOS', teamSize: 2,
  division: 'WOMENS', joinCode: 'K7MP2XQ9',
}

let account: object
/** Requests to these paths wait until they are released. */
let held: Map<string, () => void>
let answers: Record<string, () => Response>
const scrollTo = vi.fn<(x: number, y: number) => void>()

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  if (held.has(path)) await new Promise<void>((resolve) => held.set(path, resolve))
  if (answers[path]) return answers[path]()
  if (path === '/api/v1/me') return Response.json(account)
  if (path === '/api/v1/me/profile') return new Response(null, { status: 404 })
  if (path === '/api/v1/join/K7MP2XQ9') return Response.json(event)
  if (path.endsWith('/bracket')) return new Response(null, { status: 204 })
  return Response.json([])
}

const hold = (path: string) => held.set(path, () => {})
async function release(path: string) {
  const answer = held.get(path)!
  held.delete(path)
  await act(async () => answer())
}

async function open(address: string) {
  window.history.replaceState(null, '', address)
  await act(async () => void render(<App />))
}

const barLink = (name: string) => within(screen.getByRole('banner')).getByRole('link', { name })
const click = (element: Element, options?: MouseEventInit) => act(async () => void fireEvent.click(element, options))
const title = () => screen.getByRole('heading', { level: 1 }).textContent
const spinner = () => screen.queryByText('Loading…')
async function goBack() {
  await act(async () => {
    const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
    window.history.back()
    await arrived
  })
}

beforeEach(() => {
  account = { id: '1', name: 'Ana', email: 'ana@example.com', director: true, admin: false }
  held = new Map()
  answers = {}
  vi.stubGlobal('fetch', vi.fn(fakeApi))
  vi.stubGlobal('scrollTo', scrollTo)
  vi.mocked(firebase.onAuthStateChanged).mockImplementation((_auth, listener: NextOrObserver<User>) => {
    if (typeof listener === 'function') listener({ uid: '1' } as User)
    return () => {}
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  window.history.replaceState(null, '', '/')
})

it('stays signed in from page to page, with the whole bar in place', async () => {
  await open('/')
  hold('/api/v1/me')
  await click(barLink('Events'))

  expect(window.location.pathname).toBe('/events')
  expect(title()).toBe('Events')
  expect(barLink('Events')).toHaveAttribute('aria-current', 'page')
  expect(barLink('Players')).toBeInTheDocument()
  expect(barLink('Ana')).toBeInTheDocument()
  expect(firebase.onAuthStateChanged).toHaveBeenCalledOnce()
})

it('keeps the page under a spinner until the next one has loaded', async () => {
  await open('/')
  expect(spinner()).not.toBeInTheDocument()
  hold('/api/v1/players')
  await click(barLink('Players'))

  expect(title()).toBe('Sandbagger Sport')
  expect(barLink('Home')).toHaveAttribute('aria-current', 'page')
  expect(spinner()).toBeInTheDocument()

  await release('/api/v1/players')
  expect(title()).toBe('Players')
  expect(spinner()).not.toBeInTheDocument()
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
})

it('shows only the last page asked for', async () => {
  await open('/')
  hold('/api/v1/players')
  await click(barLink('Players'))
  await click(barLink('Events'))
  expect(title()).toBe('Events')

  await release('/api/v1/players')
  expect(title()).toBe('Events')
  expect(spinner()).not.toBeInTheDocument()
})

it('covers the first page with the spinner while it checks who is signed in', async () => {
  hold('/api/v1/me')
  await open('/events')
  expect(spinner()).toBeInTheDocument()
  expect(screen.queryByText(/Signing in/)).not.toBeInTheDocument()

  await release('/api/v1/me')
  expect(spinner()).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Your events' })).toBeInTheDocument()
})

it('opens the next page with its error when it fails to load', async () => {
  await open('/')
  answers['/api/v1/players'] = () => new Response(null, { status: 500 })
  await click(barLink('Players'))

  expect(title()).toBe('Players')
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load your players.')
  expect(spinner()).not.toBeInTheDocument()
})

it('goes back to the page before, where it was scrolled to', async () => {
  await open('/')
  vi.stubGlobal('scrollY', 420)
  await click(barLink('Events'))
  await goBack()

  expect(title()).toBe('Sandbagger Sport')
  expect(scrollTo).toHaveBeenLastCalledWith(0, 420)
})

it('notices on the next page that someone became a director, and keeps them when the check fails', async () => {
  account = { ...account, director: false }
  await open('/')
  expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Players' })).not.toBeInTheDocument()

  account = { ...account, director: true }
  await click(barLink('Events'))
  expect(barLink('Players')).toBeInTheDocument()

  answers['/api/v1/me'] = () => new Response(null, { status: 503 })
  await click(barLink('Home'))
  expect(barLink('Players')).toBeInTheDocument()
})

it('opens an event by its code without a reload', async () => {
  await open('/')
  fireEvent.change(screen.getByLabelText('Have an event code?'), { target: { value: 'K7MP2XQ9' } })
  await click(screen.getByRole('button', { name: 'Open event' }))

  expect(window.location.pathname + window.location.search).toBe('/join?code=K7MP2XQ9')
  expect(title()).toBe('Sunset')
})

it('leaves new tabs and the privacy policy to the browser', async () => {
  await open('/')
  // Runs after the app's own listener, and stops jsdom from trying to load the page.
  const left: boolean[] = []
  const browser = (click: MouseEvent) => {
    left.push(!click.defaultPrevented)
    click.preventDefault()
  }
  window.addEventListener('click', browser)
  await click(barLink('Events'), { ctrlKey: true })
  await click(screen.getByRole('link', { name: 'Privacy policy' }))
  window.removeEventListener('click', browser)

  expect(left).toEqual([true, true])
  expect(title()).toBe('Sandbagger Sport')
})

it('asks before leaving teams that are not saved', async () => {
  answers['/api/v1/competitions'] = () => Response.json([event])
  let saves = 0
  // The first answer is the event's teams, and the ones after it are for saving.
  answers['/api/v1/competitions/sunset-id/teams'] = () =>
    saves++ ? new Response(null, { status: 500 }) : Response.json({ teams: [] })
  const confirm = vi.fn(() => false)
  vi.stubGlobal('confirm', confirm)
  await open('/')
  await click(barLink('Events'))
  await click(screen.getByRole('link', { name: 'Teams for Sunset' }))
  await click(screen.getByRole('switch', { name: 'Edit mode' }))
  await click(screen.getByRole('button', { name: 'Add team' }))

  await click(barLink('Home'))
  expect(title()).toBe('Sunset')
  await goBack()
  expect(title()).toBe('Sunset')
  expect(window.location.pathname).toBe('/teams/sunset-id')
  expect(confirm).toHaveBeenCalledTimes(2)

  confirm.mockReturnValue(true)
  await click(barLink('Home'))
  expect(title()).toBe('Sandbagger Sport')
})
