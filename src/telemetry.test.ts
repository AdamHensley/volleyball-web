import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { redactSignInCode, startTelemetry } from './telemetry'

const API = 'https://api.example'
const FARO = 'https://faro.example/collect'
const env = { MODE: 'staging', VITE_API_BASE_URL: API } as ImportMetaEnv

const fetchMock = vi.fn((..._args: Parameters<typeof fetch>) => Promise.resolve(new Response('{}')))

beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => vi.unstubAllGlobals())

/** Calls `url` the way the API client does and returns the traceparent header that was sent. */
async function traceparentSentTo(url: string) {
  fetchMock.mockClear()
  await globalThis.fetch(new Request(url))
  const [input, init] = fetchMock.mock.calls.find(([i]) => new Request(i).url.startsWith(url))!
  return new Request(input, init).headers.get('traceparent')
}

// One test, because Faro can only be started once per page.
it('is off without a collector URL, then adds a trace header to API calls only', async () => {
  startTelemetry(env)
  expect(await traceparentSentTo(`${API}/api/v1/status`)).toBeNull()

  startTelemetry({ ...env, VITE_FARO_URL: FARO })
  expect(await traceparentSentTo(`${API}/api/v1/status`)).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/)
  expect(await traceparentSentTo('https://elsewhere.example/')).toBeNull()
})

it('keeps the code in an emailed sign-in link out of reports', () => {
  const report = { page: { url: 'https://client.example/?mode=signIn&oobCode=s3cret&lang=en' } }

  expect(redactSignInCode(report).page.url).toBe(
    'https://client.example/?mode=signIn&oobCode=redacted&lang=en',
  )
})
