import { act, render, screen, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountProvider } from '../auth/AccountProvider'
import { NextEvents } from './NextEvents'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const base = { type: 'TOURNAMENT', format: 'TWOS', teamSize: 2, division: 'MENS', joinCode: 'K7MP2XQ9' }
/** An event at a time on this device's clock, or without one. */
const event = (name: string, startsOn: string, time?: string) => ({
  ...base, id: name, name, startsOn,
  ...(time && { startTime: `${time}:00`, timeZone, startsAt: new Date(`${startsOn}T${time}`).toISOString() }),
})

let director: boolean
let run: object[]
let played: object[]
let failing: boolean

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  if (path === '/api/v1/me') return Response.json({ id: '1', name: 'Ana', email: 'ana@example.com', director, admin: false })
  if (failing) return new Response(null, { status: 500 })
  if (path === '/api/v1/competitions') return director ? Response.json(run) : new Response(null, { status: 403 })
  return Response.json(played)
}

const open = () => act(async () => void render(<AccountProvider><NextEvents /></AccountProvider>))
const tournament = () => within(screen.getByRole('region', { name: 'Next tournament' }))
const countdown = () => tournament().getByRole('timer').textContent?.trim()

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-03-01T12:00'), toFake: ['Date', 'setInterval', 'clearInterval'] })
  director = true
  run = []
  played = []
  failing = false
  vi.stubGlobal('fetch', vi.fn(fakeApi))
  vi.mocked(firebase.onAuthStateChanged).mockImplementation((_auth, listener: NextOrObserver<User>) => {
    if (typeof listener === 'function') listener({ uid: '1' } as User)
    return () => {}
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('counts down to a director’s next tournament', async () => {
  run = [event('Later', '2027-03-20', '09:00'), event('Next', '2027-03-03', '13:01'), event('Over', '2027-02-20', '09:00')]
  await open()

  expect(tournament().getByRole('heading', { name: 'Next' })).toBeInTheDocument()
  expect(countdown()).toBe('2 days 1 hour 1 minute 0 seconds')
  act(() => void vi.advanceTimersByTime(1000))
  expect(countdown()).toBe('2 days 1 hour 0 minutes 59 seconds')
  expect(tournament().getByRole('link', { name: 'Open Next' })).toHaveAttribute('href', '/teams/Next')
  expect(screen.queryByText('Later')).not.toBeInTheDocument()
  expect(screen.getByText('No current leagues.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Past events' })).toHaveAttribute('href', '/events/past')
})

it('shows a player the same, with the page that they can open', async () => {
  director = false
  played = [{ ...event('Next', '2027-03-02', '12:00'), companyName: 'Sunset Co.' }]
  await open()

  expect(countdown()).toBe('1 day 0 hours 0 minutes 0 seconds')
  expect(tournament().getByText('Hosted by Sunset Co.')).toBeInTheDocument()
  expect(tournament().getByRole('link', { name: 'Open Next' }).getAttribute('href')).toMatch(/\/join\?code=K7MP2XQ9$/)
})

it('includes an event that a director plays in', async () => {
  run = [event('Mine', '2027-03-10', '09:00')]
  played = [event('Mine', '2027-03-10', '09:00'), event('Theirs', '2027-03-05', '09:00')]
  await open()
  expect(tournament().getByRole('heading', { name: 'Theirs' })).toBeInTheDocument()
})

it.each([
  ['2027-03-01', 'Today'],
  ['2027-03-02', 'Tomorrow'],
  // Daylight saving time starts in between, in much of the US.
  ['2027-03-20', 'In 19 days'],
])('counts days to an event on %s that has no start time', async (startsOn, text) => {
  run = [event('Next', startsOn)]
  await open()
  expect(tournament().getByText(text)).toBeInTheDocument()
  expect(tournament().getByText(/add a start time/)).toBeInTheDocument()
})

it('says when an event has started, until another one is next that day', async () => {
  run = [event('Morning', '2027-03-01', '08:00'), event('Tomorrow’s', '2027-03-02', '08:00')]
  await open()
  expect(tournament().getByRole('heading', { name: 'Morning' })).toBeInTheDocument()
  expect(tournament().getByText('Started')).toBeInTheDocument()
})

it('prefers the event later today over the one that has started', async () => {
  run = [event('Evening', '2027-03-01', '18:00'), event('Morning', '2027-03-01', '08:00')]
  await open()
  expect(tournament().getByRole('heading', { name: 'Evening' })).toBeInTheDocument()
})

it('says so when nothing is coming up, or the events don’t load', async () => {
  await open()
  expect(tournament().getByText(/Nothing coming up/)).toBeInTheDocument()

  failing = true
  await open()
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load your events')
})
