import { act, fireEvent, render, screen } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { NextOrObserver, User } from 'firebase/auth'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountProvider } from '../auth/AccountProvider'
import { Company } from './Company'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('../auth/firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

let account: { director: boolean; companyName?: string }
let saveStatus: number
let changes: unknown[]

async function fakeApi(request: Request) {
  if (request.method === 'PUT') {
    const { name } = await request.json()
    changes.push([new URL(request.url).pathname, name])
    if (saveStatus !== 200) return new Response(null, { status: saveStatus })
    account = { ...account, companyName: name || undefined }
  }
  return Response.json({ id: '1', name: 'Ana', email: 'ana@example.com', admin: false, ...account })
}

const open = () =>
  act(
    async () =>
      void render(
        <AccountProvider>
          <Company />
        </AccountProvider>,
      ),
  )
const click = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })))
const type = (value: string) => fireEvent.change(screen.getByLabelText('Company name'), { target: { value } })

beforeEach(() => {
  account = { director: true }
  saveStatus = 200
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
})

it('names a company', async () => {
  await open()
  await click('Add company name')
  type(' Sunset Co. ')
  await click('Save')

  expect(changes).toEqual([['/api/v1/me/company', 'Sunset Co.']])
  expect(screen.getByText('Sunset Co.')).toBeInTheDocument()
  expect(screen.queryByLabelText('Company name')).not.toBeInTheDocument()
})

it('removes the name when it is emptied', async () => {
  account.companyName = 'Sunset Co.'
  await open()
  await click('Edit company name')
  expect(screen.getByLabelText('Company name')).toHaveValue('Sunset Co.')
  type('')
  await click('Save')

  expect(screen.getByRole('button', { name: 'Add company name' })).toBeInTheDocument()
})

it('keeps the old name when the change is cancelled', async () => {
  account.companyName = 'Sunset Co.'
  await open()
  await click('Edit company name')
  type('Other')
  await click('Cancel')

  expect(changes).toEqual([])
  expect(screen.getByText('Sunset Co.')).toBeInTheDocument()
})

it.each([
  [500, 'Could not save the company name'],
  [401, 'sign-in has expired'],
  [403, 'no longer a director'],
])('keeps what was typed when saving fails with %i', async (status, message) => {
  saveStatus = status
  await open()
  await click('Add company name')
  type('Sunset Co.')
  await click('Save')

  expect(screen.getByRole('alert')).toHaveTextContent(message)
  expect(screen.getByLabelText('Company name')).toHaveValue('Sunset Co.')
})

it('is only for directors', async () => {
  account.director = false
  await open()

  expect(screen.queryByText('Your company')).not.toBeInTheDocument()
})
