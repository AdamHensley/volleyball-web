import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { FindPlayers } from './FindPlayers'

vi.mock('../auth/firebase', () => ({ auth: null }))

const sam = {
  id: 'sam-profile', name: 'Samantha “Sam” Rivera', city: 'Phoenix', state: 'AZ', gender: 'WOMAN', skillLevel: 'BB',
  onYourList: false,
}
const added = { id: 'sam-id', name: sam.name, gender: 'WOMAN', skillLevel: 'BB', hasProfile: true }

let found: object[]
let status: number
let sent: { path: string; body: unknown }[]

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  sent.push({ path, body: await request.json() })
  if (status !== 200) return new Response(null, { status })
  return Response.json(path === '/api/v1/players/from-profile' ? added : found)
}

const click = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))

async function search(name: string) {
  fireEvent.change(screen.getByLabelText('Player’s name'), { target: { value: name } })
  await click('Search')
}

beforeEach(() => {
  found = [sam]
  status = 200
  sent = []
  vi.stubGlobal('fetch', vi.fn(fakeApi))
})

afterEach(() => vi.unstubAllGlobals())

it('finds a player and adds them', async () => {
  const onAdded = vi.fn()
  render(<FindPlayers onAdded={onAdded} />)
  await search(' sam ')
  expect(screen.getByRole('listitem')).toHaveTextContent('Woman · BB · Phoenix, AZ')

  await click(`Add ${sam.name}`)

  expect(sent).toEqual([
    { path: '/api/v1/profiles/search', body: { name: 'sam' } },
    { path: '/api/v1/players/from-profile', body: { profileId: 'sam-profile' } },
  ])
  expect(onAdded).toHaveBeenCalledWith(added)
  expect(screen.getByRole('listitem')).toHaveTextContent('On your list')
  expect(screen.queryByRole('button', { name: `Add ${sam.name}` })).not.toBeInTheDocument()
})

it('says when nobody matches', async () => {
  found = []
  render(<FindPlayers onAdded={() => {}} />)
  await search('zoe')

  expect(screen.getByRole('status')).toHaveTextContent('No player profiles match “zoe”.')
})

it.each([
  [500, 'Could not search'],
  [401, 'sign-in has expired'],
  [403, 'no longer a director'],
])('explains a search that fails with %i', async (failed, message) => {
  status = failed
  render(<FindPlayers onAdded={() => {}} />)
  await search('sam')

  expect(screen.getByRole('alert')).toHaveTextContent(message)
})
