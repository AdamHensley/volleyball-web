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
  division: 'COED', coedMix: { men: 1, women: 1 }, joinCode: 'K7MP2XQ9',
}
const alex = { id: 'alex-id', name: 'Alex Kim', gender: 'MAN', skillLevel: 'C' }
const jo = { id: 'jo-id', name: 'Jo Park', gender: 'MAN', skillLevel: 'AA' }
const sam = { id: 'sam-id', name: 'Sam Rivera', gender: 'WOMAN', skillLevel: 'BB' }
/** Has a profile, and isn't on the list until they are added. */
const bo = { id: 'bo-id', name: 'Bo Diaz', gender: 'WOMAN', skillLevel: 'A', hasProfile: true }

const final = {
  elimination: 'SINGLE',
  published: false,
  matches: [{ number: 1, section: 'WINNERS', round: 1, ifNeeded: false, first: { team: 2 }, second: { team: 1 } }],
}

let user: User | null
let players: object[]
let director: boolean
let events: object[]
let saved: string[][]
let sent: string[][][]
/** Answers each save. Tests replace it to hold a save back or fail it. */
let answerSave: () => Promise<Response>
/** The bracket the API has, if any. */
let bracket: object | null
/** Requests that change the bracket, such as 'PUT publication'. */
let bracketChanges: string[]
let answerBracket: (() => Response) | null
/** Who the API was asked to make teams from, each time. */
let rosters: string[][]
let answerBalance: () => Promise<Response>

async function fakeApi(request: Request) {
  const path = new URL(request.url).pathname
  if (path === '/api/v1/me') return Response.json({ id: '1', name: 'Ana', email: 'ana@example.com', director, admin: false })
  if (path === '/api/v1/competitions') return Response.json(events)
  if (path === '/api/v1/players') return Response.json(players)
  if (path === '/api/v1/profiles/search') return Response.json([{ ...bo, id: 'bo-profile', city: 'Mesa', state: 'AZ', onYourList: false }])
  if (path === '/api/v1/players/from-profile') return Response.json(bo)
  if (path === '/api/v1/competitions/sunset-id/teams/balanced') {
    rosters.push(((await request.json()) as { playerIds: string[] }).playerIds)
    return answerBalance()
  }
  if (path.startsWith('/api/v1/competitions/sunset-id/bracket')) {
    if (request.method === 'GET') return bracket ? Response.json(bracket) : new Response(null, { status: 204 })
    bracketChanges.push(`${request.method} ${path.split('/').at(-1)} ${await request.text()}`.trim())
    if (answerBracket) return answerBracket()
    const published = path.endsWith('/publication') && request.method === 'PUT'
    return Response.json({ ...final, published })
  }
  if (path !== '/api/v1/competitions/sunset-id/teams') return new Response(null, { status: 404 })
  if (request.method === 'PUT') {
    const body = (await request.json()) as { teams: { playerIds: string[] }[] }
    sent.push(body.teams.map((team) => team.playerIds))
    return answerSave()
  }
  return Response.json({ teams: saved.map((playerIds) => ({ playerIds })) })
}

async function open(path = '/teams/sunset-id') {
  window.history.replaceState(null, '', path)
  await act(async () => void render(<App />))
  // Everything that changes an event is in edit mode.
  const editMode = screen.queryByRole('switch', { name: 'Edit mode' })
  if (editMode) fireEvent.click(editMode)
}

const area = (name: string) => within(screen.getByRole('region', { name }))
const click = async (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole('button', { name })))

beforeEach(() => {
  user = { uid: '1' } as User
  director = true
  events = [event]
  players = [alex, jo, sam]
  saved = [['alex-id'], []]
  sent = []
  answerSave = () => Promise.resolve(Response.json({}))
  bracket = null
  bracketChanges = []
  answerBracket = null
  rosters = []
  answerBalance = () => Promise.resolve(Response.json({ teams: [{ playerIds: ['jo-id', 'sam-id'] }] }))
  vi.stubGlobal('fetch', vi.fn(fakeApi))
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

it('opens from the event list', async () => {
  await open('/events')
  expect(screen.getByRole('link', { name: 'Teams for Sunset' })).toHaveAttribute('href', '/teams/sunset-id')
})

it('shows the saved teams and who is left', async () => {
  await open()

  expect(area('Team 1').getByRole('button', { name: /Alex Kim/ })).toHaveTextContent('Man · C / Rec')
  expect(area('Team 1').getByText('Needs 1 more woman')).toBeInTheDocument()
  expect(area('Team 2').getByText('Needs 1 more man and 1 more woman')).toBeInTheDocument()
  expect(area('Not on a team').getByRole('heading')).toHaveTextContent('Not on a team (2)')
  expect(screen.getByText('0 of 2 teams ready')).toBeInTheDocument()
})

it('puts a player who was just found on a team', async () => {
  await open()
  fireEvent.change(screen.getByLabelText('Player’s name'), { target: { value: 'bo' } })
  await act(async () => void fireEvent.submit(screen.getByLabelText('Player’s name').closest('form')!))
  await act(async () => void fireEvent.click(screen.getByLabelText('Add Bo Diaz')))
  await click(/^Bo Diaz/)
  await click('Put Bo Diaz on Team 1')

  expect(sent).toEqual([[['alex-id', 'bo-id'], []]])
})

it('puts a player on a team with two taps, and saves it', async () => {
  await open()
  await click(/Sam Rivera/)
  expect(screen.getByRole('button', { name: /^Sam Rivera/ })).toHaveAttribute('aria-pressed', 'true')
  await click('Put Sam Rivera on Team 1')

  expect(sent).toEqual([[['alex-id', 'sam-id'], []]])
  expect(area('Team 1').getByText('✓ Ready')).toBeInTheDocument()
  expect(screen.getByText('1 of 2 teams ready')).toBeInTheDocument()
  expect(area('Not on a team').queryByText('Sam Rivera')).not.toBeInTheDocument()
})

it('filters the players without a team by name and skill level', async () => {
  await open()
  const pool = area('Not on a team')
  const search = (value: string) => fireEvent.change(pool.getByLabelText('Search players'), { target: { value } })
  const listed = () => pool.queryAllByRole('listitem').map((item) => item.textContent)
  expect(listed()).toEqual(['Jo ParkMan · AA', 'Sam RiveraWoman · BB'])

  search('RIV')
  expect(listed()).toEqual(['Sam RiveraWoman · BB'])
  expect(pool.getByRole('heading')).toHaveTextContent('Not on a team (1 of 2)')
  search('aa')
  expect(listed()).toEqual(['Jo ParkMan · AA'])

  // Alex is on a team already.
  search('alex')
  expect(listed()).toEqual([])
  expect(pool.getByText('No one without a team matches “alex”.')).toBeInTheDocument()
  expect(pool.getByText('Already on a team: Alex Kim (Team 1)')).toBeInTheDocument()
  expect(area('Team 1').getByText('Alex Kim')).toBeInTheDocument()

  search('')
  expect(listed()).toHaveLength(2)
})

it('names only some of the players on teams when a search fits many', async () => {
  players = Array.from({ length: 7 }, (_, i) => ({ ...jo, id: `jo-${i}`, name: `Jo ${i}` }))
  saved = [players.map((player) => (player as typeof jo).id)]
  await open()
  fireEvent.change(screen.getByLabelText('Search players'), { target: { value: 'jo' } })
  expect(screen.getByText(/^Already on a team: Jo 0 \(Team 1\).*Jo 4 \(Team 1\) and 2 more$/)).toBeInTheDocument()
})

it('puts a player who was searched for on a team', async () => {
  await open()
  fireEvent.change(screen.getByLabelText('Search players'), { target: { value: 'sam' } })
  await click(/^Sam Rivera/)
  await click('Put Sam Rivera on Team 1')
  expect(sent).toEqual([[['alex-id', 'sam-id'], []]])
  expect(screen.getByText('Already on a team: Sam Rivera (Team 1)')).toBeInTheDocument()
})

it('warns about the coed mix, but still saves', async () => {
  await open()
  await click(/Jo Park/)
  await click('Put Jo Park on Team 1')

  expect(area('Team 1').getByText('Needs 1 more woman')).toBeInTheDocument()
  expect(area('Team 1').getByText('Has 1 man too many')).toBeInTheDocument()
  expect(sent).toEqual([[['alex-id', 'jo-id'], []]])
})

it('takes a player off, starts a new team and removes a team', async () => {
  await open()
  await click(/Alex Kim/)
  await click('Take Alex Kim off their team')
  await click(/Alex Kim/)
  await click('Put Alex Kim on a new team')
  await click('Remove Team 1')
  await click('Add team')

  expect(sent).toEqual([[[], []], [[], [], ['alex-id']], [[], ['alex-id']], [[], ['alex-id'], []]])
})

it('hides players who can’t enter the division, but not from a team they’re on', async () => {
  events = [{ ...event, division: 'WOMENS', coedMix: null }]
  await open()

  expect(area('Team 1').getByText('Women’s teams can’t have men')).toBeInTheDocument()
  expect(screen.queryByText('Jo Park')).not.toBeInTheDocument()
  expect(screen.getByText(/Not shown: 1 player who/)).toBeInTheDocument()
})

it('makes balanced teams from the players chosen, saves them, and can undo it', async () => {
  await open()
  await click('Make balanced teams')
  // Only Alex is on a team, so only they are ticked.
  expect(screen.getByRole('checkbox', { name: /Alex Kim/ })).toBeChecked()
  expect(screen.getByText('1 man playing')).toBeInTheDocument()

  await click('Select all')
  fireEvent.click(screen.getByRole('checkbox', { name: /Alex Kim/ }))
  expect(screen.getByText('1 man and 1 woman playing')).toBeInTheDocument()
  await click('Make teams')

  expect(rosters).toEqual([['jo-id', 'sam-id']])
  expect(sent).toEqual([[['jo-id', 'sam-id']]])
  expect(area('Team 1').getByText('✓ Ready')).toBeInTheDocument()

  await click('Undo balanced teams')
  expect(sent.at(-1)).toEqual([['alex-id'], []])
  expect(screen.queryByRole('button', { name: 'Undo balanced teams' })).not.toBeInTheDocument()
})

it('ticks everyone who can play when no one is on a team', async () => {
  saved = []
  events = [{ ...event, division: 'MENS', coedMix: null }]
  await open()
  await click('Make balanced teams')

  expect(screen.getAllByRole('checkbox')).toHaveLength(2)
  expect(screen.getByText('2 men playing')).toBeInTheDocument()
  expect(screen.queryByText(/This replaces/)).not.toBeInTheDocument()
  await click('Select none')
  expect(screen.getByRole('button', { name: 'Make teams' })).toBeDisabled()
})

it('stops offering to undo balancing after another change', async () => {
  await open()
  await click('Make balanced teams')
  await click('Make teams')
  await click('Add team')
  expect(screen.queryByRole('button', { name: 'Undo balanced teams' })).not.toBeInTheDocument()
})

it('shows why the players can’t fill the teams, and keeps the teams there were', async () => {
  const detail = '1 man can’t make full teams of 1 man and 1 woman. Add 1 woman.'
  answerBalance = () =>
    Promise.resolve(Response.json({ detail }, { status: 422, headers: { 'Content-Type': 'application/problem+json' } }))
  await open()
  await click('Make balanced teams')
  await click('Make teams')
  expect(screen.getByRole('alert')).toHaveTextContent(detail)

  // It no longer applies once the choice changes.
  fireEvent.click(screen.getByRole('checkbox', { name: /Sam Rivera/ }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  await click('Cancel')
  expect(area('Team 1').getByText('Alex Kim')).toBeInTheDocument()
  expect(sent).toEqual([])
})

it.each([
  ['Could not make teams', () => Promise.reject(new TypeError('offline'))],
  ['sign-in has expired', () => Promise.resolve(new Response(null, { status: 401 }))],
  ['player list has changed', () => Promise.resolve(new Response(null, { status: 400 }))],
])('says "%s" when balancing fails, and can try again', async (message, answer) => {
  answerBalance = answer
  await open()
  await click('Make balanced teams')
  await click('Make teams')
  expect(screen.getByRole('alert')).toHaveTextContent(message)
  expect(screen.getByRole('button', { name: 'Make teams' })).toBeEnabled()
})

it('sends changes one at a time, and the newest one last', async () => {
  const answers: ((response: Response) => void)[] = []
  answerSave = () => new Promise((resolve) => answers.push(resolve))
  await open()
  await click('Add team')
  await click('Add team')
  await click('Add team')
  expect(sent).toHaveLength(1)

  await act(async () => answers[0](Response.json({})))
  expect(sent.map((lineup) => lineup.length)).toEqual([3, 5])
  expect(screen.getByText('Saving…')).toBeInTheDocument()
  await act(async () => answers[1](Response.json({})))
  expect(sent).toHaveLength(2)
  expect(screen.queryByText('Saving…')).not.toBeInTheDocument()
})

it('keeps a change that could not be saved, and tries again', async () => {
  answerSave = () => Promise.reject(new TypeError('offline'))
  await open()
  await click('Add team')
  expect(screen.getByRole('alert')).toHaveTextContent('Could not save')
  expect(screen.getByRole('region', { name: 'Team 3' })).toBeInTheDocument()

  answerSave = () => Promise.resolve(Response.json({}))
  await click('Try again')
  expect(sent.at(-1)).toHaveLength(3)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('says so when the sign-in has expired', async () => {
  answerSave = () => Promise.resolve(new Response(null, { status: 401 }))
  await open()
  await click('Add team')
  expect(screen.getByRole('alert')).toHaveTextContent('sign-in has expired')
})

it('makes a bracket from the teams, shows it, and publishes and unpublishes it', async () => {
  saved = [['alex-id', 'sam-id'], ['jo-id']]
  await open()
  const editor = area('Tournament bracket')
  fireEvent.click(editor.getByRole('radio', { name: /Double elimination/ }))
  expect(editor.queryByRole('button', { name: 'Publish bracket' })).not.toBeInTheDocument()
  await click('Make bracket')
  expect(editor.getByText('Match 1').closest('li')).toHaveTextContent('Match 1Team 2Jo ParkTeam 1Alex Kim, Sam Rivera')

  await click('Publish bracket')
  expect(editor.getByText('✓ Published.')).toBeInTheDocument()
  expect(editor.getByRole('link', { name: 'See what players see' })).toHaveAttribute('href', '/join?code=K7MP2XQ9')

  await click('Unpublish')
  expect(editor.getByText(/Only you can see this bracket/)).toBeInTheDocument()
  expect(bracketChanges).toEqual(['PUT bracket {"elimination":"DOUBLE"}', 'PUT publication', 'DELETE publication'])
})

it('needs two teams with players for a bracket', async () => {
  await open()
  expect(screen.getByRole('button', { name: 'Make bracket' })).toBeDisabled()
  expect(screen.getByText('Put players on at least 2 teams first.')).toBeInTheDocument()
})

it('lets players move, but not the number of teams change, while the bracket is published', async () => {
  saved = [['alex-id'], ['jo-id']]
  bracket = { ...final, published: true }
  await open()

  for (const name of ['Add team', 'Remove Team 1', 'Make balanced teams', 'Make a new bracket']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  }
  await click(/Sam Rivera/)
  expect(screen.queryByRole('button', { name: /new team/ })).not.toBeInTheDocument()
  await click('Put Sam Rivera on Team 1')
  expect(sent).toEqual([[['alex-id', 'sam-id'], ['jo-id']]])
  expect(area('Tournament bracket').getByText('Alex Kim, Sam Rivera')).toBeInTheDocument()
})

it('drops the bracket when a team is added or removed', async () => {
  saved = [['alex-id'], ['jo-id']]
  bracket = final
  await open()
  expect(screen.getByText('Match 1')).toBeInTheDocument()
  await click('Add team')
  expect(screen.queryByText('Match 1')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Make bracket' })).toBeEnabled()
})

it('points out a team that got its players after the bracket was made', async () => {
  saved = [['alex-id'], ['jo-id'], []]
  bracket = final
  await open()
  expect(screen.queryByText(/Not in this bracket/)).not.toBeInTheDocument()
  await click(/Sam Rivera/)
  await click('Put Sam Rivera on Team 3')
  expect(screen.getByText(/Not in this bracket: Team 3/)).toBeInTheDocument()
})

it('waits for the teams to be saved before it makes or publishes a bracket', async () => {
  saved = [['alex-id'], ['jo-id']]
  bracket = final
  answerSave = () => new Promise(() => {})
  await open()
  await click(/Sam Rivera/)
  await click('Put Sam Rivera on Team 1')
  expect(screen.getByRole('button', { name: 'Publish bracket' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Make a new bracket' })).toBeDisabled()
})

it.each([
  ['Team 2 has no players.', () => Response.json({ detail: 'Team 2 has no players.' }, { status: 422, headers: { 'Content-Type': 'application/problem+json' } })],
  ['sign-in has expired', () => new Response(null, { status: 401 })],
  ['already published', () => new Response(null, { status: 409 })],
  ['That didn’t work', () => Response.error()],
])('says "%s" when the bracket can’t be changed, and keeps it', async (message, answer) => {
  saved = [['alex-id'], ['jo-id']]
  bracket = final
  answerBracket = answer
  await open()
  await click('Publish bracket')
  expect(screen.getByRole('alert')).toHaveTextContent(message)
  expect(screen.getByText('Match 1')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Publish bracket' })).toBeEnabled()
})

it('says so when the event is not theirs', async () => {
  await open('/teams/someone-elses')
  expect(screen.getByRole('alert')).toHaveTextContent('isn’t one of your events')
})

it('offers to ask, instead of teams, when the person is not a director', async () => {
  director = false
  await open()
  expect(screen.getByRole('button', { name: 'Ask to be a director' })).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledOnce()
})

it('offers a sign-in, and asks for nothing, when signed out', async () => {
  user = null
  await open()
  expect(screen.getByRole('button', { name: /Google/ })).toBeInTheDocument()
  expect(fetch).not.toHaveBeenCalled()
})
