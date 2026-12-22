import createClient from 'openapi-fetch'
import { auth } from '../auth/firebase'
import type { paths } from './schema'

/**
 * Typed API client generated from the backend's OpenAPI spec.
 *
 * VITE_API_BASE_URL is empty in development (requests go to the page's own origin and
 * through the Vite proxy) and set to the API's URL in deployed builds.
 */
export const api = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_BASE_URL || window.location.origin,
  // Look up fetch on each call rather than once at import, so tests can stub it.
  fetch: (request) => globalThis.fetch(request),
})

api.use({
  async onRequest({ request }) {
    // Firebase answers from memory, and fetches a new token when this one is about to expire.
    const token = await auth?.currentUser?.getIdToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
})
