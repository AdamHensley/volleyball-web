import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountProvider } from '../auth/AccountProvider'
import { Players } from './Players'
import { chooseOption, optionsIn } from '../test/chooseOption'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const URL_PATH = '/api/v1/players'
const ana = { id: '1', name: 'Ana', email: 'ana@example.com', director: true, admin: false }
const sam = { id: 'sam-id', name: 'Sam Rivera', gender: 'WOMAN', skillLevel: 'BB' }
const alex = { id: 'alex-id', name: 'Alex Kim', gender: 'MAN', skillLevel: 'C' }

/** A small stand-in for the API: what it stores, and the status it answers changes with. */
let stored: (typeof sam)[]
let changeStatus: number | null
let listStatus: number
let director: boolean
let changes: { method: string; path: string; body: unknown }[]
let setUser: (user: User | null) => void

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  if (path === '/api/v1/me') return Response.json({ ...ana, director })
  if (request.method === 'GET') {
    return listStatus === 200 ? Response.json(stored) : new Response(null, { status: listStatus })
  }
  const text = await request.text()
  const body = text ? JSON.parse(text) : null
  changes.push({ method: request.method, path, body })
  if (changeStatus) return new Response(null, { status: changeStatus })
  const id = path.slice(URL_PATH.length + 1)
  if (request.method === 'DELETE') {
    stored = stored.filter((player) => player.id !== id)
    return new Response(null, { status: 204 })
  }
  const saved = { id: id || 'new-id', ...body }
  stored = [...stored.filter((player) => player.id !== id), saved]
  return Response.json(saved, { status: id ? 200 : 201 })
}

const open = () =>
  render(
    <AccountProvider>
      <Players />
    </AccountProvider>,
  )

async function openSignedIn() {
  open()
  act(() => setUser({ uid: '1' } as User))
  await screen.findByRole('heading', { name: 'Your players' })
  await act(async () => {})
}

function fillIn(form: HTMLElement, name: string, gender: string, skillLevel: string) {
  fireEvent.change(within(form).getByLabelText('Name'), { target: { value: name } })
  chooseOption('Gender', gender, form)
  if (skillLevel) chooseOption('Skill level', skillLevel, form)
}

const formWith = (button: string) => screen.getByRole('button', { name: button }).closest('form')!
const click = (button: string) => fireEvent.click(screen.getByRole('button', { name: button }))

beforeEach(() => {
  stored = [alex, sam]
  changeStatus = null
  listStatus = 200
  director = true
  changes = []
  vi.stubGlobal('fetch', vi.fn(fakeApi))
  vi.mocked(firebase.onAuthStateChanged).mockImplementation((_auth, listener) => {
    setUser = listener as typeof setUser
    return () => {}
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('shows nothing, and asks for nothing, when signed out', () => {
  const { container } = open()
  act(() => setUser(null))

  expect(container).toBeEmptyDOMElement()
  expect(fetch).not.toHaveBeenCalled()
})

it('shows nothing, and asks for no players, when the person is not a director', async () => {
  director = false
  const { container } = open()
  await act(async () => setUser({ uid: '1' } as User))

  expect(container).toBeEmptyDOMElement()
  expect(fetch).toHaveBeenCalledOnce()
})

it('lists players with their gender and skill level', async () => {
  await openSignedIn()

  const rows = screen.getAllByRole('listitem')
  expect(rows[0]).toHaveTextContent('Alex KimMan · C / Rec')
  expect(rows[1]).toHaveTextContent('Sam RiveraWoman · BB')
  expect(screen.getByText(/This list is private/)).toBeInTheDocument()
})

it('adds a player and clears the form for the next one', async () => {
  stored = []
  await openSignedIn()
  expect(screen.getByText(/No players yet/)).toBeInTheDocument()

  fillIn(formWith('Add player'), ' Sam Rivera ', 'Woman', 'BB')
  click('Add player')

  expect(await screen.findByText('Sam Rivera')).toBeInTheDocument()
  expect(changes).toEqual([
    { method: 'POST', path: URL_PATH, body: { name: 'Sam Rivera', gender: 'WOMAN', skillLevel: 'BB' } },
  ])
  expect(screen.getByLabelText('Name')).toHaveValue('')
  expect(screen.getByLabelText('Name')).toHaveFocus()
  expect(screen.getByLabelText('Gender')).toHaveTextContent('Choose')
  expect(screen.getByLabelText('Skill level')).toHaveTextContent('Choose')
})

it('offers the six skill levels from lowest to highest, and needs one', async () => {
  await openSignedIn()
  const form = formWith('Add player') as HTMLFormElement
  expect(optionsIn('Skill level', form)).toEqual(['C / Rec', 'B', 'BB', 'A', 'AA', 'AAA / Open'])

  fillIn(form, 'Sam', 'Woman', '')
  expect(form.checkValidity()).toBe(false)
  fillIn(form, 'Sam', 'Woman', 'AAA / Open')
  expect(form.checkValidity()).toBe(true)
})

it('changes a player', async () => {
  await openSignedIn()
  click('Edit Sam Rivera')
  const form = formWith('Save')
  expect(within(form).getByLabelText('Name')).toHaveValue('Sam Rivera')

  fillIn(form, 'Sam Lee', 'Woman', 'AA')
  click('Save')

  expect(await screen.findByText('Sam Lee')).toBeInTheDocument()
  expect(changes[0]).toMatchObject({ method: 'PUT', path: `${URL_PATH}/sam-id`, body: { skillLevel: 'AA' } })
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
})

it('changes only the skill level of a player who has a profile', async () => {
  stored = [{ ...sam, hasProfile: true } as typeof sam]
  await openSignedIn()
  expect(screen.getByRole('listitem')).toHaveTextContent('Woman · BB · Has a profile')
  click('Edit Sam Rivera')
  const form = formWith('Save')
  expect(within(form).queryByLabelText('Name')).not.toBeInTheDocument()

  expect(within(form).getByLabelText('Skill level')).toHaveFocus()
  chooseOption('Skill level', 'A', form)
  click('Save')
  await act(async () => {})

  expect(changes[0].body).toEqual({ name: 'Sam Rivera', gender: 'WOMAN', skillLevel: 'A' })
})

it('removes a player only after a second click', async () => {
  await openSignedIn()
  click('Remove Sam Rivera')
  click('Keep')
  expect(changes).toEqual([])

  click('Remove Sam Rivera')
  click('Confirm removing Sam Rivera')
  await act(async () => {})

  expect(changes).toMatchObject([{ method: 'DELETE', path: `${URL_PATH}/sam-id` }])
  expect(screen.queryByText('Sam Rivera')).not.toBeInTheDocument()
  expect(screen.getByText('Alex Kim')).toBeInTheDocument()
})

it('keeps what was typed when saving fails', async () => {
  changeStatus = 500
  await openSignedIn()
  fillIn(formWith('Add player'), 'Jo', 'Man', 'B')
  click('Add player')

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not add the player')
  expect(screen.getByLabelText('Name')).toHaveValue('Jo')
})

it('says so when the sign-in has expired', async () => {
  changeStatus = 401
  await openSignedIn()
  fillIn(formWith('Add player'), 'Jo', 'Man', 'B')
  click('Add player')

  expect(await screen.findByRole('alert')).toHaveTextContent('sign-in has expired')
})

it('says so when the person is no longer a director', async () => {
  changeStatus = 403
  await openSignedIn()
  fillIn(formWith('Add player'), 'Jo', 'Man', 'B')
  click('Add player')

  expect(await screen.findByRole('alert')).toHaveTextContent('no longer a director')
})

it('offers another try when the list does not load', async () => {
  listStatus = 500
  await openSignedIn()
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load your players')

  listStatus = 200
  click('Try again')
  expect(await screen.findByText('Sam Rivera')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
