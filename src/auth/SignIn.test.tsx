import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as firebase from 'firebase/auth'
import type { User } from 'firebase/auth'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountProvider } from './AccountProvider'
import { SignIn } from './SignIn'

const { auth } = vi.hoisted(() => ({ auth: { currentUser: null as unknown } }))

vi.mock('./firebase', () => ({ auth }))
vi.mock('firebase/auth', { spy: true })

const fb = vi.mocked(firebase)
const user = { uid: '1', getIdToken: () => Promise.resolve('id-token') } as User
const fetchMock = vi.fn<(request: Request) => Promise<Response>>()
let setUser: (user: User | null) => void

const SignInWithAccount = () => (
  <AccountProvider>
    <SignIn />
  </AccountProvider>
)

function changeUser(next: User | null) {
  auth.currentUser = next
  act(() => setUser(next))
}

function openSignedOut() {
  render(
    <StrictMode>
      <SignInWithAccount />
    </StrictMode>,
  )
  changeUser(null)
}

const failWith = (code: string) => Object.assign(new Error(code), { code })

function enterEmail(email: string, button: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: email } })
  fireEvent.click(screen.getByRole('button', { name: button }))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fb.onAuthStateChanged.mockImplementation((_auth, listener) => {
    setUser = listener as typeof setUser
    return () => {}
  })
  fb.isSignInWithEmailLink.mockImplementation((_auth, link) => link.includes('oobCode='))
  fb.signInWithPopup.mockResolvedValue({} as firebase.UserCredential)
  fb.sendSignInLinkToEmail.mockResolvedValue()
  fb.signInWithEmailLink.mockResolvedValue({} as firebase.UserCredential)
  fb.signOut.mockResolvedValue()
})

afterEach(() => {
  auth.currentUser = null
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('signed in', () => {
  it('shows who the API says it is, and signs out', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: '1', name: 'Sam Rivera', email: 'sam@example.com' }))
    render(<SignInWithAccount />)
    changeUser(user)

    expect(await screen.findByText('Signed in as Sam Rivera')).toBeInTheDocument()
    expect(fetchMock.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer id-token')

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(fb.signOut).toHaveBeenCalledWith(auth)
  })

  it('says so when the API does not confirm the sign-in', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    render(<SignInWithAccount />)
    changeUser(user)

    expect(await screen.findByText(/the API didn’t confirm it/)).toBeInTheDocument()
  })
})

describe('asking to be a director', () => {
  const sam = { id: '1', name: 'Sam Rivera', email: 'sam@example.com', director: false, admin: false }
  const ask = async () =>
    act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Ask to be a director' })))

  async function openAs(account: object) {
    fetchMock.mockResolvedValueOnce(Response.json(account))
    render(<SignInWithAccount />)
    changeUser(user)
    await screen.findByText('Signed in as Sam Rivera')
  }

  it('asks, and says that the request is waiting', async () => {
    await openAs(sam)
    fetchMock.mockResolvedValueOnce(Response.json({ ...sam, directorRequest: 'WAITING' }))
    await ask()

    const request = fetchMock.mock.calls[1][0]
    expect([request.method, new URL(request.url).pathname]).toEqual(['PUT', '/api/v1/me/director-request'])
    expect(screen.getByText(/waiting for approval/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ask to be a director' })).not.toBeInTheDocument()
  })

  it('can ask again after a failure', async () => {
    await openAs(sam)
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    await ask()

    expect(screen.getByRole('alert')).toHaveTextContent('Could not send your request')
    expect(screen.getByRole('button', { name: 'Ask to be a director' })).toBeEnabled()
  })

  it('says when the request was declined', async () => {
    await openAs({ ...sam, directorRequest: 'DECLINED' })
    expect(screen.getByText(/was declined/)).toBeInTheDocument()
  })

  it('offers directors nothing to ask for, and only admins the approval page', async () => {
    await openAs({ ...sam, director: true, directorRequest: 'APPROVED' })
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    cleanup()

    await openAs({ ...sam, director: true, admin: true })
    expect(screen.getByRole('link', { name: 'Approve directors' })).toHaveAttribute('href', '/directors')
  })
})

describe('Google and Apple', () => {
  it('opens Google', async () => {
    openSignedOut()
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    await act(async () => {})

    expect(fb.signInWithPopup.mock.calls[0][1].providerId).toBe('google.com')
  })

  it('opens Apple, only where it is switched on', async () => {
    openSignedOut()
    expect(screen.queryByRole('button', { name: 'Continue with Apple' })).not.toBeInTheDocument()

    vi.stubEnv('VITE_APPLE_SIGN_IN', 'true')
    changeUser(user)
    changeUser(null)
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Apple' }))
    await act(async () => {})

    expect(fb.signInWithPopup.mock.calls[0][1].providerId).toBe('apple.com')
  })

  it('explains a failure, but not a window the person closed', async () => {
    openSignedOut()
    const google = screen.getByRole('button', { name: 'Continue with Google' })

    fb.signInWithPopup.mockRejectedValueOnce(failWith('auth/popup-closed-by-user'))
    fireEvent.click(google)
    await act(async () => {})
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    fb.signInWithPopup.mockRejectedValueOnce(failWith('auth/popup-blocked'))
    fireEvent.click(google)
    expect(await screen.findByRole('alert')).toHaveTextContent('blocked the sign-in window')
  })
})

describe('emailed link', () => {
  const openFromEmail = () => window.history.replaceState(null, '', '/?mode=signIn&oobCode=abc')

  it('sends a link', async () => {
    openSignedOut()
    enterEmail('sam@example.com', 'Email me a sign-in link')

    expect(await screen.findByText(/We sent a sign-in link to sam@example.com/)).toBeInTheDocument()
    expect(fb.sendSignInLinkToEmail).toHaveBeenCalledWith(auth, 'sam@example.com', {
      url: `${window.location.origin}/`,
      handleCodeInApp: true,
    })
  })

  it('signs in once, without typing, on the device that asked for it', async () => {
    localStorage.setItem('volleyball.signInEmail', 'sam@example.com')
    openFromEmail()
    openSignedOut()
    await act(async () => {})

    expect(fb.signInWithEmailLink).toHaveBeenCalledExactlyOnceWith(
      auth,
      'sam@example.com',
      expect.stringContaining('oobCode=abc'),
    )
    expect(window.location.search).toBe('')
    expect(localStorage).toHaveLength(0)
  })

  it('asks for the email on another device, and allows a second try after a typo', async () => {
    openFromEmail()
    openSignedOut()
    expect(screen.getByLabelText('Confirm the email address you used')).toBeInTheDocument()

    fb.signInWithEmailLink.mockRejectedValueOnce(failWith('auth/invalid-email'))
    enterEmail('typo@example.com', 'Sign in')
    expect(await screen.findByRole('alert')).toHaveTextContent('isn’t the email address')

    enterEmail('sam@example.com', 'Sign in')
    await act(async () => {})
    expect(fb.signInWithEmailLink).toHaveBeenCalledTimes(2)
    expect(window.location.search).toBe('')
  })

  it('offers all the options again when the link has expired', async () => {
    localStorage.setItem('volleyball.signInEmail', 'sam@example.com')
    openFromEmail()
    fb.signInWithEmailLink.mockRejectedValueOnce(failWith('auth/invalid-action-code'))
    openSignedOut()

    expect(await screen.findByRole('alert')).toHaveTextContent('expired or was already used')
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
  })
})
