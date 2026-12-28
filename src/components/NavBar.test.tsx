import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'
import { chooseOption } from '../test/chooseOption'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const event = {
  id: 'sunset-id', type: 'TOURNAMENT', name: 'Sunset', startsOn: '2027-05-01', format: 'TWOS', teamSize: 2,
  division: 'WOMENS', joinCode: 'K7MP2XQ9', companyName: 'Beach Club',
}
const bracket = {
  bracket: {
    elimination: 'SINGLE',
    published: true,
    matches: [{ number: 1, section: 'WINNERS', round: 1, ifNeeded: false, first: { team: 1 }, second: { team: 2 } }],
  },
  teams: [{ number: 1, playerNames: ['Alex'] }, { number: 2, playerNames: ['Blair'] }],
}

let user: User | null
let account: { name: string; director: boolean; admin: boolean; companyName?: string }
let published: boolean
const scrolledTo = vi.fn<(id: string) => void>()

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  if (path === '/api/v1/me/company') account.companyName = (await request.json()).name
  if (path === '/api/v1/me' || path === '/api/v1/me/company') {
    return Response.json({ id: '1', email: 'ana@example.com', ...account })
  }
  if (path === '/api/v1/me/profile') return new Response(null, { status: 404 })
  if (path === '/api/v1/join/K7MP2XQ9') return Response.json(event)
  if (path.endsWith('/bracket')) return published ? Response.json(bracket) : new Response(null, { status: 204 })
  return Response.json([])
}

async function open(address: string) {
  window.history.replaceState(null, '', address)
  await act(async () => void render(<App />))
}

const bar = () => within(screen.getByRole('banner'))
const links = () => bar().getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])

const current = () =>
  bar().getAllByRole('link').filter((link) => link.hasAttribute('aria-current')).map((link) => link.textContent)

beforeEach(() => {
  user = { uid: '1' } as User
  account = { name: 'Ana', director: true, admin: false, companyName: 'Sunset Co.' }
  published = false
  vi.stubGlobal('fetch', vi.fn(fakeApi))
  // jsdom can't scroll.
  Element.prototype.scrollIntoView = function () {
    scrolledTo(this.id)
  }
  vi.mocked(firebase.onAuthStateChanged).mockImplementation((_auth, listener: NextOrObserver<User>) => {
    if (typeof listener === 'function') listener(user)
    return () => {}
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  window.history.replaceState(null, '', '/')
})

it('shows a director their company, and links to their lists and account', async () => {
  await open('/')

  expect(links()).toEqual([
    ['Sunset Co.', '/'],
    ['Home', '/'],
    ['Events', '/events'],
    ['Players', '/players'],
    ['Ana', '/account'],
  ])
  expect(current()).toEqual(['Home'])
  expect(screen.queryByRole('heading', { name: 'Your events' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Your players' })).not.toBeInTheDocument()
})

it('gives events their own page, with a link to the past ones', async () => {
  await open('/events')

  expect(current()).toEqual(['Events'])
  expect(screen.getByRole('heading', { name: 'Your events' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Past events' })).toHaveAttribute('href', '/events/past')
})

it('keeps Events marked on the past events page', async () => {
  await open('/events/past')

  expect(current()).toEqual(['Events'])
  expect(screen.getByRole('heading', { name: 'Your events' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Upcoming events' })).toHaveAttribute('href', '/events')
})

it('gives players the events page, but not the players page', async () => {
  account = { name: 'Sam', director: false, admin: false }
  await open('/events')

  expect(links().map(([label]) => label)).toEqual(['Sandbagger Sport', 'Home', 'Events', 'Sam'])
  expect(screen.getByRole('heading', { name: 'Events you play in' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Your events' })).not.toBeInTheDocument()
})

it('gives a director’s players their own page', async () => {
  await open('/players')

  expect(current()).toEqual(['Players'])
  expect(screen.getByRole('heading', { name: 'Your players' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Find players' })).toBeInTheDocument()
})

it('offers a sign-in instead of the players when signed out', async () => {
  user = null
  await open('/players')

  expect(screen.getByRole('button', { name: /Google/ })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Your players' })).not.toBeInTheDocument()
})

it('falls back to the app’s name, and gives admins the approval page', async () => {
  account = { name: 'Ana', director: true, admin: true }
  await open('/')

  expect(links()[0]).toEqual(['Sandbagger Sport', '/'])
  expect(links()).toContainEqual(['Approve directors', '/directors'])
})

it('offers a sign-in to everyone else', async () => {
  user = null
  await open('/')
  expect(links()).toEqual([['Sandbagger Sport', '/'], ['Home', '/'], ['Sign in', '/account']])
})

it('does not show an email address as the name', async () => {
  account.name = 'ana@example.com'
  await open('/')
  expect(links().at(-1)).toEqual(['Your account', '/account'])
})

it('shows the event’s company on its page, not the visitor’s own', async () => {
  await open('/join?code=K7MP2XQ9')
  expect(links()[0]).toEqual(['Beach Club', '/'])
  expect(current()).toEqual([])
})

it('links to the bracket once it is published, and scrolls to it when the address says so', async () => {
  published = true
  await open('/join?code=K7MP2XQ9#bracket')

  expect(links()).toContainEqual(['Bracket', '#bracket'])
  expect(scrolledTo).toHaveBeenCalledExactlyOnceWith('bracket')
})

it('updates the bar when the company is renamed on the account page', async () => {
  await open('/account')
  expect(screen.getByRole('heading', { name: 'Your player profile' })).toBeInTheDocument()
  expect(screen.getByText('ana@example.com')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Edit company name' }))
  fireEvent.change(screen.getByLabelText('Company name'), { target: { value: 'Dune Club' } })
  await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Save' })))

  expect(links()[0]).toEqual(['Dune Club', '/'])
})

it('lets people sign in on the account page', async () => {
  user = null
  await open('/account')
  expect(screen.getByRole('button', { name: /Google/ })).toBeInTheDocument()
  expect(screen.queryByText('Your player profile')).not.toBeInTheDocument()
})

it('goes to the upcoming events after creating one from the past events', async () => {
  await open('/events/past')
  fireEvent.click(screen.getByRole('button', { name: 'Create new event' }))
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Dunes' } })
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-05-01' } })
  fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '09:00' } })
  chooseOption('Format', '2s')
  chooseOption('Division', 'Men’s')
  await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Create event' })))

  expect(window.location.pathname).toBe('/events')
  expect(screen.getByRole('link', { name: 'Past events' })).toBeInTheDocument()
})
