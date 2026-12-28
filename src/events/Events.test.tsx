import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountProvider } from '../auth/AccountProvider'
import { Events, PastEvents } from './Events'
import { chooseOption, optionsIn } from '../test/chooseOption'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const URL_PATH = '/api/v1/competitions'
const ana = { id: '1', name: 'Ana', email: 'ana@example.com', director: true, admin: false }
const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const sunset = {
  id: 'sunset-id',
  type: 'TOURNAMENT',
  name: 'Sunset',
  startsOn: '2027-05-01',
  format: 'FOURS',
  teamSize: 4,
  division: 'COED',
  coedMix: { men: 1, women: 3 },
  joinCode: 'K7MP2XQ9',
  startTime: '18:30:00',
  timeZone: deviceZone,
  startsAt: new Date('2027-05-01T18:30').toISOString(),
}
const kings = {
  ...sunset, id: 'kings-id', name: 'Kings', startsOn: '2027-04-01', format: 'TWOS', teamSize: 2, division: 'MENS', coedMix: null, joinCode: null,
  startTime: undefined, timeZone: undefined, startsAt: undefined,
}

let changes: { method: string; path: string; body: unknown }[]
let user: User | null
let stored: object[]
let changeStatus: number | null

async function fakeApi(request: Request) {
  if (request.url.endsWith('/api/v1/me')) return Response.json(ana)
  if (request.method === 'GET') return Response.json(stored)
  const text = await request.text()
  changes.push({ method: request.method, path: new URL(request.url).pathname, body: text ? JSON.parse(text) : null })
  if (changeStatus) return new Response(null, { status: changeStatus })
  if (request.method === 'POST') stored = [...stored, { ...sunset, ...JSON.parse(text), id: 'new-id' }]
  return request.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({})
}

const open = (page = <Events />) =>
  render(
    <AccountProvider>
      {page}
    </AccountProvider>,
  )

async function openSignedIn() {
  open()
  await screen.findByText('Sunset')
}

const formWith = (button: string) => screen.getByRole('button', { name: button }).closest('form')!
const click = async (button: string) =>
  act(async () => void fireEvent.click(screen.getByRole('button', { name: button })))
const type = (form: HTMLElement, label: string, value: string) =>
  fireEvent.change(within(form).getByLabelText(label), { target: { value } })

beforeEach(() => {
  changes = []
  stored = [sunset, kings]
  changeStatus = null
  user = { uid: '1' } as User
  vi.stubGlobal('fetch', vi.fn(fakeApi))
  vi.mocked(firebase.onAuthStateChanged).mockImplementation((_auth, listener: NextOrObserver<User>) => {
    if (typeof listener === 'function') listener(user)
    return () => {}
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('shows nothing, and asks for nothing, when signed out', () => {
  user = null
  const { container } = open()

  expect(container).toBeEmptyDOMElement()
  expect(fetch).not.toHaveBeenCalled()
})

it('lists events with their own date, division, format and coed mix', async () => {
  await openSignedIn()

  const rows = screen.getAllByRole('listitem')
  // Soonest first.
  expect(rows[0]).toHaveTextContent('KingsApr 1, 2027 · Men’s 2s')
  expect(rows[0]).not.toHaveTextContent('+')
  expect(rows[1]).toHaveTextContent('SunsetMay 1, 2027, 6:30 PM · Coed 4s · 1 man + 3 women')
  expect(screen.getByRole('heading', { name: 'Tournaments' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Leagues' })).toBeInTheDocument()
  expect(screen.getByText('No current leagues.')).toBeInTheDocument()
})

it('creates a coed event, half and half unless changed, then shows the list with it', async () => {
  await openSignedIn()
  await click('Create new event')
  const form = formWith('Create event')
  type(form, 'Event name', ' Spring Open ')
  type(form, 'Date', '2027-03-20')
  type(form, 'Start time', '09:00')
  chooseOption('Division', 'Coed', form)
  expect(within(form).queryByLabelText('Each team has')).not.toBeInTheDocument()

  chooseOption('Format', '2s', form)
  expect(optionsIn('Each team has', form)).toEqual(['1 man + 1 woman'])
  chooseOption('Format', '4s', form)
  expect(optionsIn('Each team has', form)).toEqual(['1 man + 3 women', '2 men + 2 women', '3 men + 1 woman'])
  expect(within(form).getByLabelText('Each team has')).toHaveTextContent('2 men + 2 women')
  await click('Create event')

  expect(changes).toEqual([
    {
      method: 'POST',
      path: URL_PATH,
      body: {
        type: 'TOURNAMENT', name: 'Spring Open', startsOn: '2027-03-20', startTime: '09:00', timeZone: deviceZone,
        format: 'FOURS', division: 'COED',
        coedMix: { men: 2, women: 2 },
      },
    },
  ])
  expect(screen.queryByLabelText('Event name')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Your events' })).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  expect(screen.getByText('Spring Open')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Create new event' })).toHaveFocus()
})

it('shows the form in place of the list only after a click, until it is canceled', async () => {
  await openSignedIn()
  expect(screen.queryByLabelText('Event name')).not.toBeInTheDocument()

  await click('Create new event')
  expect(screen.getByLabelText('Event name')).toHaveFocus()
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument()

  await click('Cancel')
  expect(screen.queryByLabelText('Event name')).not.toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  expect(changes).toEqual([])
})

it('keeps the form and what was typed when creating fails', async () => {
  changeStatus = 500
  await openSignedIn()
  await click('Create new event')
  const form = formWith('Create event')
  type(form, 'Event name', 'Queens')
  type(form, 'Date', '2027-03-20')
  type(form, 'Start time', '09:00')
  chooseOption('Format', '4s', form)
  chooseOption('Division', 'Women’s', form)
  await click('Create event')

  expect(screen.getByRole('alert')).toHaveTextContent('Could not add the event')
  expect(screen.getByLabelText('Event name')).toHaveValue('Queens')

  await click('Cancel')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByText('Sunset')).toBeInTheDocument()
})

it('sends no coed mix for the other divisions', async () => {
  await openSignedIn()
  await click('Create new event')
  const form = formWith('Create event')
  type(form, 'Event name', 'Queens')
  type(form, 'Date', '2027-03-20')
  type(form, 'Start time', '09:00')
  chooseOption('Format', '4s', form)
  chooseOption('Division', 'Women’s', form)
  expect(within(form).queryByLabelText('Each team has')).not.toBeInTheDocument()
  await click('Create event')

  expect(changes).toHaveLength(1)
  expect(changes[0].body).not.toHaveProperty('coedMix')
})

it('needs every field', async () => {
  await openSignedIn()
  await click('Create new event')
  const form = formWith('Create event') as HTMLFormElement
  await click('Create event')
  expect(changes).toEqual([])
  const labels = ['Event name', 'Date', 'Start time', 'Format', 'Division']
  for (const label of labels) expect(within(form).getByLabelText(label)).toBeInvalid()
})

it('edits an event, starting from what was saved', async () => {
  await openSignedIn()
  await click('Edit Sunset')
  const form = formWith('Save')
  expect(within(form).getByLabelText('Event name')).toHaveValue('Sunset')
  expect(within(form).getByLabelText('Date')).toHaveValue('2027-05-01')
  expect(within(form).getByLabelText('Start time')).toHaveValue('18:30')
  expect(within(form).getByLabelText('Each team has')).toHaveTextContent('1 man + 3 women')

  chooseOption('Each team has', '3 men + 1 woman', form)
  await click('Save')

  expect(changes).toMatchObject([
    { method: 'PUT', path: `${URL_PATH}/sunset-id`, body: { name: 'Sunset', startTime: '18:30', coedMix: { men: 3, women: 1 } } },
  ])
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
})

it('keeps the time zone of an event that is somewhere else', async () => {
  // Honolulu and Kathmandu never share a clock with each other, so one of them differs from this device.
  const timeZone = deviceZone === 'Pacific/Honolulu' ? 'Asia/Kathmandu' : 'Pacific/Honolulu'
  stored = [{ ...sunset, timeZone, startsAt: '2027-05-02T04:30:00Z' }]
  await openSignedIn()
  if (timeZone === 'Pacific/Honolulu') expect(screen.getByRole('listitem')).toHaveTextContent('6:30 PM HST')

  await click('Edit Sunset')
  await click('Save')
  expect(changes).toMatchObject([{ body: { startTime: '18:30', timeZone } }])
})

it('changes an event from before start times without asking for one', async () => {
  await openSignedIn()
  await click('Edit Kings')
  await click('Save')
  expect(changes).toHaveLength(1)
  expect(changes[0].body).not.toHaveProperty('startTime')
  expect(changes[0].body).not.toHaveProperty('timeZone')
})

it('shows past events ten at a time, latest first', async () => {
  stored = [
    sunset,
    ...Array.from({ length: 21 }, (_, i) => ({
      ...kings, id: `past-${i}`, name: `Past ${i + 1}`, startsOn: `2025-01-${String(31 - i).padStart(2, '0')}`,
    })),
  ]
  open(<PastEvents />)
  await screen.findByText('Past 1')
  const names = () => screen.getAllByRole('listitem').map((row) => /^Past \d+?(?=Jan)/.exec(row.textContent!)?.[0])

  expect(names()).toEqual(Array.from({ length: 10 }, (_, i) => `Past ${i + 1}`))
  expect(screen.queryByText('Sunset')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Create new event' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()

  await click('Next')
  expect(names()[0]).toBe('Past 11')
  await click('Next')
  expect(names()).toEqual(['Past 21'])
  expect(screen.getByText('Page 3 of 3')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()

  // The last page goes away with its only event.
  stored = stored.slice(0, -1)
  await click('Remove Past 21')
  await click('Confirm removing Past 21')
  expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
  expect(names()).toHaveLength(10)
})

it('shares an event by code, QR and link until it is over', async () => {
  const writeText = vi.fn(() => Promise.resolve())
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
  await openSignedIn()
  // Kings is over, so the API sends no code for it.
  expect(screen.queryByRole('button', { name: 'Share Kings' })).not.toBeInTheDocument()

  await click('Share Sunset')
  expect(screen.getByText('K7MP-2XQ9')).toBeInTheDocument()
  expect(screen.getByTitle('QR code that opens Sunset')).toBeInTheDocument()
  await click('Copy link')
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join?code=K7MP2XQ9`)
  expect(screen.getByText('Link copied.')).toBeInTheDocument()

  await click('Share Sunset')
  expect(screen.queryByText('K7MP-2XQ9')).not.toBeInTheDocument()
})

it('shows the link when it cannot be copied', async () => {
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: () => Promise.reject(new Error()) } })
  await openSignedIn()
  await click('Share Sunset')
  await click('Copy link')

  expect(screen.getByText(/\/join\?code=K7MP2XQ9/)).toBeInTheDocument()
})

it('removes an event only after a second click', async () => {
  await openSignedIn()
  await click('Remove Kings')
  expect(changes).toEqual([])
  await click('Confirm removing Kings')

  expect(changes).toMatchObject([{ method: 'DELETE', path: `${URL_PATH}/kings-id` }])
})
