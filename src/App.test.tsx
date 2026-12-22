import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./auth/firebase', () => ({ auth: null }))

afterEach(() => vi.unstubAllGlobals())

// Google requires the home page to link to the same policy as the sign-in consent screen.
it('links to the privacy policy', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ status: 'UP', version: '1' })))
  render(<App />)
  await screen.findByText(/API UP/)

  expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy')
})
