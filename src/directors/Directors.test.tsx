import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const PATH = '/api/v1/admin/directors'
const since = '2026-12-20T18:00:00Z'
const own = { accountId: '1', status: 'APPROVED', since }
const early = { accountId: 'early-id', status: 'APPROVED', since }
const sam = { accountId: 'sam-id', name: 'Sam Rivera', email: 'sam@example.com', status: 'WAITING', since }
const kim = { accountId: 'kim-id', name: 'kim@example.com', email: 'kim@example.com', status: 'DECLINED', since }

let admin: boolean
let people: { accountId: string; status: string }[]
let changes: string[]
let changeStatus: number
let listStatus: number

async function fakeApi({ url, method }: Request) {
  const path = new URL(url).pathname
  if (path === '/api/v1/me') {
    return Response.json({ id: '1', name: 'Ana', email: 'ana@example.com', director: true, admin })
  }
  if (method === 'GET') return listStatus === 200 ? Response.json(people) : new Response(null, { status: listStatus })
  changes.push(`${method} ${path.slice(PATH.length)}`)
  return new Response(null, { status: changeStatus })
}

const open = () => act(async () => void render(<App />))
const click = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))
const group = (name: string) => within(screen.getByRole('region', { name }))

beforeEach(() => {
  admin = true
  people = [sam, own, early, kim]
  changes = []
  changeStatus = 204
  listStatus = 200
  window.history.replaceState(null, '', '/directors')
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

it('groups people by where their request stands, without the admin', async () => {
  await open()

  expect(group('Waiting for approval').getByRole('listitem')).toHaveTextContent('sam@example.com · Asked Dec 20, 2026')
  expect(group('Directors').getAllByRole('listitem')).toHaveLength(1)
  expect(group('Directors').getByRole('listitem')).toHaveTextContent('Unnamed director')
  expect(group('Directors').getByRole('listitem')).toHaveTextContent('Account ID early-id')
  expect(group('Declined').getAllByText(/kim@example.com/)).toHaveLength(1)
})

it('approves a request', async () => {
  await open()
  people = [{ ...sam, status: 'APPROVED' }]
  await click('Approve Sam Rivera')

  expect(changes).toEqual(['POST /sam-id/approve'])
  expect(group('Waiting for approval').getByText('No requests are waiting.')).toBeInTheDocument()
  expect(group('Directors').getByText('Sam Rivera')).toBeInTheDocument()
})

it('declines a request, and can approve it after all', async () => {
  await open()
  people = [{ ...sam, status: 'DECLINED' }]
  await click('Decline Sam Rivera')
  await click('Approve Sam Rivera')

  expect(changes).toEqual(['POST /sam-id/decline', 'POST /sam-id/approve'])
})

it('removes a director only after a second click', async () => {
  people = [{ ...sam, status: 'APPROVED' }]
  await open()
  await click('Remove Sam Rivera')
  await click('Keep Sam Rivera')
  expect(changes).toEqual([])

  await click('Remove Sam Rivera')
  people = []
  await click('Confirm removing Sam Rivera')
  expect(changes).toEqual(['DELETE /sam-id'])
  expect(screen.getByText('No directors besides you.')).toBeInTheDocument()
})

it('shows the latest list when someone was already decided on another device', async () => {
  changeStatus = 404
  await open()
  people = []
  await click('Decline Sam Rivera')

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText('Sam Rivera')).not.toBeInTheDocument()
})

it('keeps the request when the decision could not be sent', async () => {
  changeStatus = 500
  await open()
  await click('Approve Sam Rivera')

  expect(screen.getByRole('alert')).toHaveTextContent('Could not approve Sam Rivera')
  expect(screen.getByRole('button', { name: 'Approve Sam Rivera' })).toBeEnabled()
})

it('offers another try when the list does not load', async () => {
  listStatus = 500
  await open()
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load the directors')

  listStatus = 200
  await click('Try again')
  expect(screen.getByText('Sam Rivera')).toBeInTheDocument()
})

it('is only for admins', async () => {
  admin = false
  await open()

  expect(screen.getByRole('alert')).toHaveTextContent('Only an admin')
  expect(fetch).toHaveBeenCalledOnce()
})
