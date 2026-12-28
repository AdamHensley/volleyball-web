import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

vi.mock('../auth/firebase', () => ({ auth: null }))

const event = {
  id: 'sunset-id',
  type: 'TOURNAMENT',
  name: 'Sunset',
  startsOn: '2027-05-01',
  format: 'TWOS',
  teamSize: 2,
  division: 'WOMENS',
  coedMix: null,
  joinCode: 'K7MP2XQ9',
}

const fetchMock = vi.fn<(request: Request) => Promise<Response>>()

beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  window.history.replaceState(null, '', '/')
})

const unpublished = () => new Response(null, { status: 204 })

/** Answers with the event, these players and this bracket, depending on the address. */
const respond = (players: () => Response, bracket = unpublished) =>
  fetchMock.mockImplementation(async ({ url }) => {
    if (url.endsWith('/players')) return players()
    return url.endsWith('/bracket') ? bracket() : Response.json(event)
  })

const open = (address: string) => {
  window.history.replaceState(null, '', address)
  render(<App />)
}

it('opens the event in the link', async () => {
  respond(() => Response.json([]))
  open('/join?code=K7MP-2XQ9')

  expect(await screen.findByRole('heading', { name: 'Sunset' })).toBeInTheDocument()
  expect(screen.getByText(/May 1, 2027 · Women’s 2s/)).toBeInTheDocument()
  expect(new URL(fetchMock.mock.calls[0][0].url).pathname).toBe('/api/v1/join/K7MP-2XQ9')
  expect(screen.getByText('No players yet.')).toBeInTheDocument()
})

it('says which company hosts the event, if it has a name', async () => {
  respond(() => Response.json([]))
  open('/join?code=K7MP2XQ9')
  await screen.findByRole('heading', { name: 'Sunset' })
  expect(screen.queryByText(/Hosted by/)).not.toBeInTheDocument()
  cleanup()

  fetchMock.mockImplementation(async ({ url }) =>
    url.endsWith('/bracket') ? unpublished() : Response.json(url.endsWith('/players') ? [] : { ...event, companyName: 'Sunset Co.' }),
  )
  open('/join?code=K7MP2XQ9')
  expect(await screen.findByText('Hosted by Sunset Co.')).toBeInTheDocument()
})

it('lists the players, even when two share a name', async () => {
  respond(() => Response.json([{ name: 'Alex' }, { name: 'Sam Rivera' }, { name: 'Sam Rivera' }]))
  open('/join?code=K7MP2XQ9')

  expect(await screen.findByRole('heading', { name: 'Players (3)' })).toBeInTheDocument()
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Alex', 'Sam Rivera', 'Sam Rivera'])
})

it('still shows the event when its players fail to load, and can try again', async () => {
  let players = new Response(null, { status: 500 })
  respond(() => players)
  open('/join?code=K7MP2XQ9')

  expect(await screen.findByRole('heading', { name: 'Sunset' })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load the players')
  players = Response.json([{ name: 'Alex' }])
  await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Try again' })))

  expect(screen.getByText('Alex')).toBeInTheDocument()
})

it('shows the bracket and the teams once they are published', async () => {
  const names = [{ name: 'Alex' }, { name: 'Blair' }, { name: 'Casey' }]
  respond(
    () => Response.json(names),
    () =>
      Response.json({
        bracket: {
          elimination: 'SINGLE',
          published: true,
          matches: [
            { number: 1, section: 'WINNERS', round: 1, ifNeeded: false, first: { team: 2 }, second: { team: 1 } },
            { number: 2, section: 'WINNERS', round: 2, ifNeeded: false, first: { team: 3 }, second: { winnerOf: 1 } },
          ],
        },
        teams: names.map(({ name }, index) => ({ number: index + 1, playerNames: [name] })),
      }),
  )
  open('/join?code=K7MP2XQ9')

  expect(await screen.findByRole('heading', { name: 'Final' })).toBeInTheDocument()
  expect(screen.getByText('Match 2').closest('li')).toHaveTextContent('Match 2Team 3CaseyWinner of match 1')
  expect(screen.getByRole('heading', { name: 'Teams (3)' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: /Players/ })).not.toBeInTheDocument()
})

it('still shows the event and its players when the bracket fails to load', async () => {
  respond(
    () => Response.json([{ name: 'Alex' }]),
    () => new Response(null, { status: 500 }),
  )
  open('/join?code=K7MP2XQ9')

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the bracket')
  expect(screen.getByText('Alex')).toBeInTheDocument()
})

it('asks for another code when no event has this one', async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 404 }))
  open('/join?code=AAAAAAAA')

  expect(await screen.findByRole('alert')).toHaveTextContent('No event has this code')
  expect(screen.getByLabelText('Have an event code?')).toBeInTheDocument()
})

it('asks for a code, without calling the API, when the link has none', async () => {
  open('/join')

  expect(await screen.findByLabelText('Have an event code?')).toBeInTheDocument()
  expect(fetchMock).not.toHaveBeenCalled()
})

it('can try again after a failure', async () => {
  fetchMock.mockRejectedValue(new Error('offline'))
  open('/join?code=K7MP2XQ9')
  const retry = await screen.findByRole('button', { name: 'Try again' })
  respond(() => Response.json([]))
  await act(async () => void fireEvent.click(retry))

  expect(screen.getByRole('heading', { name: 'Sunset' })).toBeInTheDocument()
})

it('takes a typed code from the home page, with or without a dash', async () => {
  fetchMock.mockResolvedValue(Response.json({ status: 'UP', version: '1' }))
  open('/')
  await screen.findByText(/API UP/)
  const input = screen.getByLabelText('Have an event code?')

  expect(input).toHaveAttribute('name', 'code')
  expect(input.closest('form')).toHaveAttribute('action', '/join')
  for (const code of ['K7MP2XQ9', 'k7mp-2xq9', ' K7MP 2XQ9 ']) {
    fireEvent.change(input, { target: { value: code } })
    expect(input).toBeValid()
  }
  fireEvent.change(input, { target: { value: 'K7MP' } })
  expect(input).toBeInvalid()
})
