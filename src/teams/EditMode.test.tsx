import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const sunset = {
  id: 'sunset-id', type: 'TOURNAMENT', name: 'Sunset', startsOn: '2027-05-01', format: 'TWOS', teamSize: 2,
  division: 'MENS', joinCode: 'K7MP2XQ9',
}
const alex = { id: 'alex-id', name: 'Alex Kim', gender: 'MAN', skillLevel: 'C' }
const jo = { id: 'jo-id', name: 'Jo Park', gender: 'MAN', skillLevel: 'AA' }
const final = {
  elimination: 'SINGLE',
  published: false,
  matches: [{ number: 1, section: 'WINNERS', round: 1, ifNeeded: false, first: { team: 2 }, second: { team: 1 } }],
}

let saved: string[][]
let bracket: object | null
/** The status that changes are answered with. */
let changeStatus: number
let changes: string[]

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  if (path === '/api/v1/me') {
    return Response.json({ id: '1', name: 'Ana', email: 'ana@example.com', director: true, admin: false })
  }
  if (request.method === 'PUT') {
    changes.push(path)
    if (changeStatus !== 200) return new Response(null, { status: changeStatus })
    return Response.json({ ...sunset, ...(await request.json()) })
  }
  if (path === '/api/v1/competitions') return Response.json([sunset])
  if (path === '/api/v1/players') return Response.json([alex, jo])
  if (path.endsWith('/bracket')) return bracket ? Response.json(bracket) : new Response(null, { status: 204 })
  return Response.json({ teams: saved.map((playerIds) => ({ playerIds })) })
}

async function open() {
  window.history.replaceState(null, '', '/teams/sunset-id')
  await act(async () => void render(<App />))
}

const editMode = () => screen.getByRole('switch', { name: 'Edit mode' })
const click = async (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))

beforeEach(() => {
  saved = [['alex-id'], ['jo-id']]
  bracket = final
  changeStatus = 200
  changes = []
  vi.stubGlobal('fetch', vi.fn(fakeApi))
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

it('opens with the teams and bracket, and nothing that changes them', async () => {
  await open()

  expect(editMode()).not.toBeChecked()
  expect(screen.getByRole('link', { name: 'Bracket' })).toHaveAttribute('href', '#bracket')
  const teams = within(screen.getByRole('list', { name: 'Teams' })).getAllByRole('listitem')
  expect(teams[1]).toHaveTextContent('Team 2Jo ParkMan · AA')
  expect(screen.getByText('Match 1')).toBeInTheDocument()
  expect(screen.getByText(/Only you can see this bracket/)).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('says what is missing from a new event', async () => {
  saved = []
  bracket = null
  await open()
  expect(screen.getByText(/No teams yet/)).toBeInTheDocument()
  expect(screen.getByText(/No bracket yet/)).toBeInTheDocument()
})

it('links to the players’ page once the bracket is published', async () => {
  bracket = { ...final, published: true }
  await open()
  expect(screen.getByRole('link', { name: 'the players’ page' })).toHaveAttribute('href', '/join?code=K7MP2XQ9')
})

it('keeps the changes when edit mode is turned off', async () => {
  await open()
  fireEvent.click(editMode())
  await click('Add team')
  fireEvent.click(editMode())

  expect(screen.getByRole('heading', { name: 'Teams (3)' })).toBeInTheDocument()
  // The API removes the bracket when the number of teams changes.
  expect(screen.getByText(/No bracket yet/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add team' })).not.toBeInTheDocument()
})

it('still warns about unsaved changes after edit mode is turned off', async () => {
  changeStatus = 500
  await open()
  fireEvent.click(editMode())
  await click('Add team')
  fireEvent.click(editMode())
  expect(screen.getByRole('alert')).toHaveTextContent('aren’t saved')

  changeStatus = 200
  fireEvent.click(editMode())
  await click('Try again')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('changes the event’s details', async () => {
  await open()
  fireEvent.click(editMode())
  await click('Edit event details')
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Sunrise' } })
  await click('Save')

  expect(changes).toEqual(['/api/v1/competitions/sunset-id'])
  expect(screen.getByRole('heading', { name: 'Sunrise' })).toBeInTheDocument()
  expect(screen.queryByLabelText('Event name')).not.toBeInTheDocument()
})

it.each([
  [500, 'Could not save the event'],
  [401, 'sign-in has expired'],
  [403, 'no longer a director'],
])('keeps what was typed when saving the details fails with %i', async (status, message) => {
  changeStatus = status
  await open()
  fireEvent.click(editMode())
  await click('Edit event details')
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Sunrise' } })
  await click('Save')

  expect(screen.getByRole('alert')).toHaveTextContent(message)
  expect(screen.getByLabelText('Event name')).toHaveValue('Sunrise')
})
