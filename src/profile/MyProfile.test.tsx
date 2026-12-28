import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountProvider } from '../auth/AccountProvider'
import { MyEvents } from './MyEvents'
import { MyProfile } from './MyProfile'
import { shrinkPhoto } from './shrinkPhoto'
import { chooseOption } from '../test/chooseOption'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })
// jsdom can't draw images.
vi.mock('./shrinkPhoto', () => ({ shrinkPhoto: vi.fn() }))

const sam = {
  firstName: 'Samantha', lastName: 'Rivera', nickname: 'Sam', name: 'Samantha “Sam” Rivera', city: 'Phoenix',
  state: 'AZ', gender: 'WOMAN', skillLevel: 'BB', searchable: true,
}
const event = { type: 'TOURNAMENT', format: 'TWOS', teamSize: 2, division: 'WOMENS' }

let profile: object | null
let events: object[]
let user: User | null
/** Statuses for requests that should fail, such as "PUT /photo". */
let failures: Record<string, number>
let changes: { request: string; type: string | null; body: string }[]

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  if (path === '/api/v1/me') {
    return Response.json({ id: '1', name: 'Sam', email: 'sam@example.com', director: false, admin: false })
  }
  if (path === '/api/v1/me/competitions') return Response.json(events)
  const key = `${request.method} ${path.slice('/api/v1/me/profile'.length)}`
  if (request.method !== 'GET') {
    changes.push({ request: key, type: request.headers.get('Content-Type'), body: await request.text() })
  }
  if (failures[key]) return new Response(null, { status: failures[key] })
  if (key === 'PUT ') profile = { ...sam, ...JSON.parse(changes.at(-1)!.body) }
  if (key === 'PUT /photo') profile = { ...profile, photoId: 'photo-id' }
  if (key === 'DELETE ') profile = null
  if (request.method === 'DELETE') return new Response(null, { status: 204 })
  if (key === 'GET /photo') return new Response('jpeg')
  return profile ? Response.json(profile) : new Response(null, { status: 404 })
}

const open = (page = <MyProfile />) =>
  act(
    async () =>
      void render(
        <AccountProvider>
          {page}
        </AccountProvider>,
      ),
  )
const click = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

function fillIn() {
  type('First name', ' Samantha ')
  type('Last name', 'Rivera')
  type('City', 'Phoenix')
  chooseOption('State', 'Arizona')
  chooseOption('Gender', 'Woman')
  chooseOption('Skill level', 'BB')
}

beforeEach(() => {
  profile = sam
  events = []
  user = { uid: '1' } as User
  failures = {}
  changes = []
  vi.stubGlobal('fetch', vi.fn(fakeApi))
  URL.createObjectURL = () => 'blob:photo'
  URL.revokeObjectURL = () => {}
  // From a response, because fetch can't send jsdom's own kind of Blob.
  vi.mocked(shrinkPhoto).mockImplementation(() => new Response('small').blob())
  vi.mocked(firebase.onAuthStateChanged).mockImplementation((_auth, listener: NextOrObserver<User>) => {
    if (typeof listener === 'function') listener(user)
    return () => {}
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('shows nothing, and asks for nothing, when signed out', async () => {
  user = null
  await open()
  expect(screen.queryByText('Your player profile')).not.toBeInTheDocument()
  expect(fetch).not.toHaveBeenCalled()
})

it('creates a profile, after confirming the age', async () => {
  profile = null
  await open()

  await click('Create a player profile')
  fillIn()
  const form = screen.getByLabelText('City').closest('form')!
  expect(form.checkValidity()).toBe(false)
  fireEvent.click(screen.getByLabelText('I’m 13 or older.'))
  expect(form.checkValidity()).toBe(true)
  await click('Create profile')

  expect(changes).toHaveLength(1)
  expect(JSON.parse(changes[0].body)).toEqual({
    firstName: 'Samantha', lastName: 'Rivera', city: 'Phoenix', state: 'AZ', gender: 'WOMAN', skillLevel: 'BB',
    searchable: true,
  })
  expect(screen.getByText('Woman · BB · Phoenix, AZ')).toBeInTheDocument()
})

it('changes a profile and hides it from directors', async () => {
  await open()
  await click('Edit profile')
  expect(screen.getByLabelText('Nickname (optional)')).toHaveValue('Sam')
  type('City', 'Tempe')
  fireEvent.click(screen.getByLabelText(/Let directors find me/))
  await click('Save profile')

  expect(JSON.parse(changes[0].body)).toMatchObject({ city: 'Tempe', nickname: 'Sam', searchable: false })
  expect(screen.getByText(/Directors can’t find you/)).toBeInTheDocument()
})

it('adds a photo, made small first', async () => {
  await open()
  await click('Edit profile')
  const file = new File(['big'], 'me.png', { type: 'image/png' })
  await act(async () => void fireEvent.change(screen.getByLabelText('Photo (optional)'), { target: { files: [file] } }))
  expect(shrinkPhoto).toHaveBeenCalledWith(file)
  await click('Save profile')

  await waitFor(() => expect(changes).toHaveLength(2))
  expect(changes[1]).toEqual({ request: 'PUT /photo', type: 'image/jpeg', body: 'small' })
  await waitFor(() => expect(document.querySelector('.profile__summary img')).toHaveAttribute('src', 'blob:photo'))
})

it('removes a photo', async () => {
  profile = { ...sam, photoId: 'photo-id' }
  await open()
  await click('Edit profile')
  await click('Remove photo')
  await click('Save profile')

  expect(changes.map(({ request }) => request)).toEqual(['PUT ', 'DELETE /photo'])
})

it('says so when a file is not a photo it can open', async () => {
  vi.mocked(shrinkPhoto).mockRejectedValue(new Error('no'))
  await open()
  await click('Edit profile')
  const file = new File(['?'], 'me.heic')
  await act(async () => void fireEvent.change(screen.getByLabelText('Photo (optional)'), { target: { files: [file] } }))

  expect(screen.getByRole('alert')).toHaveTextContent('Could not open that photo')
})

it.each([
  ['PUT ', 500, 'Could not save your profile'],
  ['PUT ', 401, 'sign-in has expired'],
  ['DELETE /photo', 500, 'Your details are saved, but the photo isn’t'],
])('keeps the form open when %s fails with %i', async (request, status, message) => {
  profile = { ...sam, photoId: 'photo-id' }
  failures = { [request]: status }
  await open()
  await click('Edit profile')
  type('City', 'Tempe')
  await click('Remove photo')
  await click('Save profile')

  expect(screen.getByRole('alert')).toHaveTextContent(message)
  expect(screen.getByLabelText('City')).toHaveValue('Tempe')
})

it('deletes the profile only after a second click', async () => {
  await open()
  await click('Delete profile')
  await click('Keep')
  expect(changes).toEqual([])

  await click('Delete profile')
  await click('Yes, delete it')
  expect(screen.getByRole('button', { name: 'Create a player profile' })).toBeInTheDocument()
})

it('lists upcoming events soonest first, and past events on their own', async () => {
  // Noon, so that it's the same day in every time zone the tests run in.
  vi.useFakeTimers({ now: new Date('2027-05-01T12:00'), toFake: ['Date'] })
  events = [
    { ...event, id: '4', name: 'Later', startsOn: '2027-06-01', joinCode: 'K7MP2XQ9', companyName: 'Sunset Co.' },
    { ...event, id: '3', name: 'Today', startsOn: '2027-05-01', joinCode: 'B7MP2XQ9' },
    { ...event, id: '2', name: 'Recent', startsOn: '2027-04-30', joinCode: 'C7MP2XQ9' },
    { ...event, id: '1', name: 'Old', startsOn: '2026-05-01' },
  ]
  await open(<><MyEvents /><MyEvents over /></>)
  vi.useRealTimers()

  const upcoming = within(screen.getByRole('list', { name: 'Upcoming tournaments' })).getAllByRole('listitem')
  expect(upcoming[0]).toHaveTextContent('Today')
  expect(upcoming[1]).toHaveTextContent('Hosted by Sunset Co.')
  const past = within(screen.getByRole('list', { name: 'Past tournaments' })).getAllByRole('listitem')
  expect(past[0]).toHaveTextContent('Recent')
  expect(past[1]).toHaveTextContent('Old')
  expect(screen.getByRole('link', { name: 'Open Later' }).getAttribute('href')).toMatch(/\/join\?code=K7MP2XQ9$/)
  expect(screen.queryByRole('link', { name: 'Open Old' })).not.toBeInTheDocument()
})

it('says how to get into events when there are none', async () => {
  await open(<MyEvents />)
  expect(screen.getByText(/None yet/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'your account' })).toHaveAttribute('href', '/account')
})
